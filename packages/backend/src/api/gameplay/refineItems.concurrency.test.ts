import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { refineOrdersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { establishMine } from "#testing/establishMine.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { ReleaseItemsErrorResponses } from "./releaseItems.error.ts"

describe("refinery and release commitments", () => {
  it("should preserve the first refinery reservation when a release waits on the same turn", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, target, gameId } = await establishMine(server, worker)
    await owner.client.gameplay.construction.mutate({ gameId, turn: 5, action: "submit", planetId: target.id, site: 2, type: "REFINERY" })
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    await advanceTestTurn(gameId, 6, [owner, visitor], worker)
    const view = await owner.client.gameplay.getPlayerView.query({ gameId })
    const factory = view.buildings.find((b) => b.type === "REFINERY")
    const colony = view.warehouses.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(factory)
    Assert.isDefined(colony)
    const ids = colony.items
      .filter((item) => item.ownerPlayerId !== null)
      .slice(0, 4)
      .map((i) => i.id)
    const common = { gameId, turn: 7, action: "submit" as const, planetId: target.id }
    // Act
    await using blocker = await concurrency.blockWrites(refineOrdersTable)
    const plan = Result.tryCatch(owner.client.gameplay.refineItems.mutate({ ...common, refineryId: factory.id, itemIds: ids }))
    const writer = await concurrency.waitForBlockedQuery({
      blockedBy: blocker.pid,
      command: "insert",
      table: refineOrdersTable,
      lock: "table",
    })
    const release = Result.tryCatch(owner.client.gameplay.releaseItems.mutate({ ...common, itemIds: ids.slice(0, 1) }))
    await concurrency.waitForBlockedQuery({ blockedBy: writer, command: "select", table: turnsTable, lock: "row" })
    await blocker.release()
    // Assert
    expect(Result.isSuccess(await plan)).toBe(true)
    const rejected = await release
    Assert.isTrue(Result.isFailure(rejected))
    expect(rejected.error).toMatchObject({ message: ReleaseItemsErrorResponses.SELECTION_UNAVAILABLE.message, data: { code: "CONFLICT" } })
    const plans = await owner.client.gameplay.getPlayerView.query({ gameId })
    expect(plans.refineOrders.map((o) => o.itemIds)).toStrictEqual([ids])
    expect(plans.releaseOrders).toStrictEqual([])
  })
})
