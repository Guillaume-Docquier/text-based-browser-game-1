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

describe("refinery and release commitments", () => {
  it("should preserve the first refinery reservation when a release waits on the same turn", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, target, gameId } = await establishMine(server, worker)
    const opening = await owner.client.gameplay.getPlayerView.query({ gameId })
    const center = opening.buildings.filter((b) => b.planetId === target.id).find((b) => b.type === "COMMAND_CENTER")
    Assert.isDefined(center)
    await owner.client.gameplay.submitOrder.mutate({
      gameId,
      turn: 5,
      payload: { type: "construction", buildingId: center.id, site: 2, buildingType: "REFINERY" },
    })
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
    const common = { gameId, turn: 7 }
    // Act
    await using blocker = await concurrency.blockWrites(ordersTable)
    const plan = Result.tryCatch(
      owner.client.gameplay.submitOrder.mutate({
        ...common,
        payload: { type: "refining", buildingId: factory.id, itemIds: ids, output: "owner" },
      }),
    )
    const writer = await concurrency.waitForBlockedQuery({
      blockedBy: blocker.pid,
      command: "insert",
      table: ordersTable,
      lock: "table",
    })
    const release = Result.tryCatch(
      owner.client.gameplay.submitOrder.mutate({ ...common, payload: { type: "release", planetId: target.id, itemIds: ids.slice(0, 1) } }),
    )
    await concurrency.waitForBlockedQuery({ blockedBy: writer, command: "select", table: turnsTable, lock: "row" })
    await blocker.release()
    // Assert
    expect(Result.isSuccess(await plan)).toBe(true)
    const rejected = await release
    Assert.isTrue(Result.isFailure(rejected))
    expect(rejected.error).toMatchObject({ message: OrderErrorResponses.ITEM_RESERVED.message, data: { code: "CONFLICT" } })
    const plans = await readPrivatePlanningState(owner.client, common)
    expect(plans.orders.map((o) => o.payload)).toStrictEqual([{ type: "refining", buildingId: factory.id, itemIds: ids, output: "owner" }])
  })
})
