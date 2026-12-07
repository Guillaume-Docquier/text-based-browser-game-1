import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ordersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { readPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { stockColony } from "#testing/stockColony.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"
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
      const common = { gameId, turn }
      const load = async (): Promise<void> => {
        await owner.client.gameplay.submitOrder.mutate({ ...common, payload: { type: "load", shipId: homeShip.id, itemIds: [a.id] } })
      }
      const release = async (): Promise<void> => {
        await owner.client.gameplay.submitOrder.mutate({ ...common, payload: { type: "release", planetId: target.id, itemIds: [a.id] } })
      }
      const race = {
        load: { first: load, second: release },
        release: { first: release, second: load },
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
      expect(rejected.error).toMatchObject({ message: OrderErrorResponses.ITEM_RESERVED.message, data: { code: "CONFLICT" } })
      const state = await readPrivatePlanningState(owner.client, common)
      expect(state.orders.map((o) => o.payload.type)).toStrictEqual([firstKind])
      await owner.client.gameplay.submitOrder.mutate({ ...common, payload: { type: "release", planetId: target.id, itemIds: [b.id] } })
    },
  )
})
