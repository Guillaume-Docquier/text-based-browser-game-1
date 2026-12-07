import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { loadOrdersTable, unloadOrdersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { loadTransports } from "#testing/loadTransports.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { LoadItemsErrorResponses } from "./loadItems.error.ts"
import { UnloadItemsErrorResponses } from "./unloadItems.error.ts"
describe("load and unload share one ship action", () => {
  it.each(["load", "unload"] as const)("should keep the first %s when both commands contend on the same open turn", async (firstKind) => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, turn, gameId, target, homeShip, a, warehouse } = await loadTransports(server, worker)
    const pickup = warehouse.items.filter((item) => item.ownerPlayerId === null)[2]
    Assert.isDefined(pickup)
    const common = { gameId, turn, action: "submit" as const, shipId: homeShip.id }
    const load = async (): Promise<void> => {
      await owner.client.gameplay.loadItems.mutate({ ...common, planetId: target.id, itemIds: [pickup.id] })
    }
    const unload = async (): Promise<void> => {
      await owner.client.gameplay.unloadItems.mutate({
        ...common,
        destination: { kind: "planet", id: target.id },
        output: "owner",
        itemIds: [a.id],
      })
    }
    const race = {
      load: { first: load, second: unload, table: loadOrdersTable, error: UnloadItemsErrorResponses },
      unload: { first: unload, second: load, table: unloadOrdersTable, error: LoadItemsErrorResponses },
    }[firstKind]
    // Act
    await using blocker = await concurrency.blockWrites(race.table)
    const first = Result.tryCatch(race.first())
    const writer = await concurrency.waitForBlockedQuery({ blockedBy: blocker.pid, command: "insert", table: race.table, lock: "table" })
    const second = Result.tryCatch(race.second())
    await concurrency.waitForBlockedQuery({ blockedBy: writer, command: "select", table: turnsTable, lock: "row" })
    await blocker.release()
    // Assert
    expect(Result.isSuccess(await first)).toBe(true)
    const rejected = await second
    Assert.isTrue(Result.isFailure(rejected))
    expect(rejected.error).toMatchObject({ data: { code: "CONFLICT" }, message: race.error.SELECTION_UNAVAILABLE.message })
    const state = await owner.client.gameplay.getPlayerView.query({ gameId })
    expect(state.loadOrders.length + state.unloadOrders.length).toBe(1)
    expect(state.ships.find((s) => s.id === homeShip.id)?.cargo).toHaveLength(2)
  })
})
