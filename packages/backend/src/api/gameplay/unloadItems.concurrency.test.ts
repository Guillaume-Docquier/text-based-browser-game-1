import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ordersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { loadTransports } from "#testing/loadTransports.ts"
import { readPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"
describe("load and unload share one ship action", () => {
  it.each(["load", "unload"] as const)("should keep the first %s when both commands contend on the same open turn", async (firstKind) => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, turn, gameId, homeShip, a, warehouse } = await loadTransports(server, worker)
    const pickup = warehouse.items.filter((item) => item.ownerPlayerId === null)[2]
    Assert.isDefined(pickup)
    const common = { gameId, turn }
    const load = async (): Promise<void> => {
      await owner.client.gameplay.submitOrder.mutate({ ...common, payload: { type: "load", shipId: homeShip.id, itemIds: [pickup.id] } })
    }
    const unload = async (): Promise<void> => {
      await owner.client.gameplay.submitOrder.mutate({
        ...common,
        payload: { type: "unload", shipId: homeShip.id, itemIds: [a.id], output: "owner" },
      })
    }
    const race = {
      load: { first: load, second: unload },
      unload: { first: unload, second: load },
    }[firstKind]
    // Act
    await using blocker = await concurrency.blockWrites(ordersTable)
    const first = Result.tryCatch(race.first())
    const writer = await concurrency.waitForBlockedQuery({ blockedBy: blocker.pid, command: "insert", table: ordersTable, lock: "table" })
    const second = Result.tryCatch(race.second())
    await concurrency.waitForBlockedQuery({ blockedBy: writer, command: "select", table: turnsTable, lock: "row" })
    await blocker.release()
    // Assert
    expect(Result.isSuccess(await first)).toBe(true)
    const rejected = await second
    Assert.isTrue(Result.isFailure(rejected))
    expect(rejected.error).toMatchObject({ data: { code: "CONFLICT" }, message: OrderErrorResponses.SHIP_RESERVED.message })
    const state = await owner.client.gameplay.getPlayerView.query({ gameId })
    const plans = await readPrivatePlanningState(owner.client, common)
    expect(plans.orders.map((o) => o.payload.type)).toStrictEqual([firstKind])
    expect(state.ships.find((s) => s.id === homeShip.id)?.cargo).toHaveLength(2)
  })
})
