import { Assert, mulberry32Prng, Range, Result, Rng, type RngState } from "@guillaume-docquier/tools-ts"
import { and, eq, sql } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { LAST_PLAYABLE_TURN } from "shared/turn-resolution/endingAfterTurn.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import type { Database } from "#lib/db/createDb.ts"
import { ordersTable, playersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { readPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { stockColony } from "#testing/stockColony.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"

describe.each([
  { timing: "during play", earliest: 1, ending: undefined },
  { timing: "on the final turn", earliest: LAST_PLAYABLE_TURN, ending: "LOSS" },
])("settlement recovery $timing", ({ earliest, ending }) => {
  it("should meet SAVE-0002 When a failed settlement is retried by a fresh worker, the closed turn's orders and saved generator state produce one set of awards and one committed generator advance.", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: first } = await createTurnProcessorStub({ db })
    const farm = await stockColony(server, first)
    const { gameId, owner, visitor, homeShip, guestShip, warehouse, players } = farm
    const turn = Math.max(earliest, farm.turn)
    for (let current = farm.turn; current < turn; current++) {
      await advanceTestTurn(gameId, current, players, first)
    }
    const scope = { gameId, turn }
    const [contested, otherPublic] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    const privateItem = warehouse.items.find((item) => item.ownerPlayerId === homeShip.ownerPlayerId)
    Assert.isDefined(contested)
    Assert.isDefined(otherPublic)
    Assert.isDefined(privateItem)
    const ownOrder = await owner.client.gameplay.submitOrder.mutate({
      ...scope,
      payload: { type: "load", shipId: homeShip.id, itemIds: [contested.id, privateItem.id] },
    })
    const guestOrder = await visitor.client.gameplay.submitOrder.mutate({
      ...scope,
      payload: { type: "load", shipId: guestShip.id, itemIds: [contested.id, otherPublic.id] },
    })
    const initial = await owner.client.gameplay.getPlayerView.query({ gameId })
    const saved = await turnGenerator(db, gameId, turn)
    const rng = Rng.fromState(saved, mulberry32Prng)
    const contenders = [homeShip.id, guestShip.id].sort()
    const winningShip = contenders[rng.int(Range.integer({ min: 0, max: 1 }))]
    Assert.isDefined(winningShip)
    for (const player of players) {
      await player.client.gameplay.updateReadiness.mutate({ ...scope, isReady: true })
    }

    // Act
    await using block = await concurrency.blockWrites(playersTable)
    const attempt = first.processNextDueTurn()
    const writer = await concurrency.waitForBlockedQuery({ blockedBy: block.pid, command: "update", table: playersTable, lock: "table" })
    await db.execute(sql`select pg_cancel_backend(${writer})`)
    const failed = await attempt
    await block.release()
    const afterFailure = await owner.client.gameplay.getPlayerView.query({ gameId })
    const ownPlan = await readPrivatePlanningState(owner.client, scope)
    const guestPlan = await readPrivatePlanningState(visitor.client, scope)
    const seedAfterFailure = await turnGenerator(db, gameId, turn)
    const { turnProcessor: restarted, turnsRepository } = await createTurnProcessorStub({ db })
    const reset = await turnsRepository.resetProcessingAttempt(scope)
    const retried = await restarted.processNextDueTurn()
    const repeated = await restarted.processNextDueTurn()
    const settled = await owner.client.gameplay.getPlayerView.query({ gameId })

    // Assert
    expect(failed).toBe("failed")
    expect(afterFailure).toStrictEqual(initial)
    expect(ownPlan.orders).toStrictEqual([ownOrder])
    expect(guestPlan.orders).toStrictEqual([guestOrder])
    expect(seedAfterFailure).toStrictEqual(saved)
    expect(reset).toStrictEqual(Result.Success({ reset: true }))
    expect(retried).toBe("processed")
    expect(repeated).toBe("idle")
    expect(settled.turn).toBe(Math.min(turn + 1, LAST_PLAYABLE_TURN))
    expect(settled.ending?.outcome).toBe(ending)
    const awards = settled.ships.flatMap((ship) =>
      ship.cargo.map((item) => ({ shipId: ship.id, itemId: item.id, owner: item.ownerPlayerId })),
    )
    expect(awards).toHaveLength(3)
    expect(awards).toContainEqual({ shipId: homeShip.id, itemId: privateItem.id, owner: homeShip.ownerPlayerId })
    expect(awards).toContainEqual({ shipId: guestShip.id, itemId: otherPublic.id, owner: guestShip.ownerPlayerId })
    expect(awards).toContainEqual({
      shipId: winningShip,
      itemId: contested.id,
      owner: initial.ships.find((ship) => ship.id === winningShip)?.ownerPlayerId,
    })
    Assert.isDefined(settled.turn)
    expect(await turnGenerator(db, gameId, settled.turn)).toStrictEqual(rng.getState())
    expect(
      await db
        .select({ id: ordersTable.id })
        .from(ordersTable)
        .where(and(eq(ordersTable.gameId, gameId), eq(ordersTable.turn, turn))),
    ).toStrictEqual([])
  })
})

async function turnGenerator(db: Database, gameId: GameId, turn: number): Promise<RngState<number>> {
  const [row] = await db
    .select({ generatorState: turnsTable.rngGeneratorState, spareNormal: turnsTable.rngSpareNormal })
    .from(turnsTable)
    .where(and(eq(turnsTable.gameId, gameId), eq(turnsTable.turn, turn)))
  Assert.isDefined(row)
  return row
}
