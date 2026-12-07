import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ordersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { establishMine } from "#testing/establishMine.ts"
import { readPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"

describe("overlapping release commitments", () => {
  it("should commit only one of two overlapping releases without reserving the rejected companion item", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, target, gameId } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    await advanceTestTurn(gameId, 6, [owner, visitor], worker)
    const read = owner.client.gameplay.getPlayerView.query
    const colony = (await read({ gameId })).warehouses.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a, b, c] = colony.items.filter((item) => item.ownerPlayerId !== null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    const common = { gameId, turn: 7 }
    const submit = async (itemIds: Array<typeof a.id>): Promise<void> => {
      await owner.client.gameplay.submitOrder.mutate({ ...common, payload: { type: "release", planetId: target.id, itemIds } })
    }
    // Act
    await using blocker = await concurrency.blockWrites(ordersTable)
    const first = Result.tryCatch(submit([a.id, b.id]))
    const writer = await concurrency.waitForBlockedQuery({
      blockedBy: blocker.pid,
      command: "insert",
      table: ordersTable,
      lock: "table",
    })
    const second = Result.tryCatch(submit([b.id, c.id]))
    await concurrency.waitForBlockedQuery({ blockedBy: writer, command: "select", table: turnsTable, lock: "row" })
    await blocker.release()
    // Assert
    expect(Result.isSuccess(await first)).toBe(true)
    const rejected = await second
    Assert.isTrue(Result.isFailure(rejected))
    expect(rejected.error).toMatchObject({ message: OrderErrorResponses.ITEM_RESERVED.message, data: { code: "CONFLICT" } })
    await submit([c.id])
    const plan = await readPrivatePlanningState(owner.client, common)
    expect(
      plan.orders
        .map((o) => o.payload)
        .filter((o) => o.type === "release")
        .map((o) => o.itemIds),
    ).toStrictEqual(expect.arrayContaining([[a.id, b.id], [c.id]]))
  })
})
