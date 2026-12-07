import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { releaseOrdersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { establishMine } from "#testing/establishMine.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { ReleaseItemsErrorResponses } from "./releaseItems.error.ts"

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
    const read = owner.client.gameplay.getPlayerView.query,
      submit = owner.client.gameplay.releaseItems.mutate
    const colony = (await read({ gameId })).warehouses.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a, b, c] = colony.items.filter((item) => item.ownerPlayerId !== null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    const common = { action: "submit" as const, gameId, turn: 7, planetId: target.id }
    // Act
    await using blocker = await concurrency.blockWrites(releaseOrdersTable)
    const first = Result.tryCatch(submit({ ...common, itemIds: [a.id, b.id] }))
    const writer = await concurrency.waitForBlockedQuery({
      blockedBy: blocker.pid,
      command: "insert",
      table: releaseOrdersTable,
      lock: "table",
    })
    const second = Result.tryCatch(submit({ ...common, itemIds: [b.id, c.id] }))
    await concurrency.waitForBlockedQuery({ blockedBy: writer, command: "select", table: turnsTable, lock: "row" })
    await blocker.release()
    // Assert
    expect(Result.isSuccess(await first)).toBe(true)
    const rejected = await second
    Assert.isTrue(Result.isFailure(rejected))
    expect(rejected.error).toMatchObject({ message: ReleaseItemsErrorResponses.SELECTION_UNAVAILABLE.message, data: { code: "CONFLICT" } })
    await submit({ ...common, itemIds: [c.id] })
    const view = await read({ gameId })
    expect(view.releaseOrders.map((o) => o.itemIds)).toStrictEqual(expect.arrayContaining([[a.id, b.id], [c.id]]))
  })
})
