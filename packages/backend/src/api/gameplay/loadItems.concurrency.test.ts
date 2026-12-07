import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { loadOrdersTable, releaseOrdersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { stockColony } from "#testing/stockColony.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { LoadItemsErrorResponses } from "./loadItems.error.ts"
import { ReleaseItemsErrorResponses } from "./releaseItems.error.ts"
describe("shared load and release commitments", () => {
  it.each(["load", "release"] as const)(
    "should preserve the first %s after overlapping requests contend on the open turn",
    async (firstKind) => {
      // Arrange
      await using postgres = await createConcurrencyTestDb()
      const { db, concurrency } = postgres
      using server = new ApiServer(await createApiStub({ db }))
      const { turnProcessor: worker } = await createTurnProcessorStub({ db })
      const { owner, gameId, turn, warehouse, homeShip, target } = await stockColony(server, worker)
      const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null)
      Assert.isDefined(a)
      Assert.isDefined(b)
      const common = { gameId, turn, action: "submit" as const, planetId: target.id, itemIds: [a.id] }
      const load = async (): Promise<void> => {
        await owner.client.gameplay.loadItems.mutate({ ...common, shipId: homeShip.id })
      }
      const release = async (): Promise<void> => {
        await owner.client.gameplay.releaseItems.mutate(common)
      }
      const race = {
        load: { table: loadOrdersTable, first: load, second: release, error: ReleaseItemsErrorResponses },
        release: { table: releaseOrdersTable, first: release, second: load, error: LoadItemsErrorResponses },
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
      expect(rejected.error).toMatchObject({ message: race.error.SELECTION_UNAVAILABLE.message, data: { code: "CONFLICT" } })
      const state = await owner.client.gameplay.getPlayerView.query({ gameId })
      expect(state.loadOrders.length + state.releaseOrders.length).toBe(1)
      await owner.client.gameplay.releaseItems.mutate({ ...common, itemIds: [b.id] })
    },
  )
})
