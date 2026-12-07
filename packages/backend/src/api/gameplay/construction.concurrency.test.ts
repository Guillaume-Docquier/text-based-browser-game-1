import { Assert, Result, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { and, eq, sql } from "drizzle-orm"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { SubmitOrder } from "shared/domain/orders/Order.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { buildingsTable, ordersTable, planetsTable, playersTable, turnsTable } from "#lib/db/schema.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { readPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"

describe("construction reservations", () => {
  it.each(["submit", "cancel"] as const)("should reject a waiting %s after the deadline under the turn lock", async (action) => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const alice = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await alice.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234, turnIntervalSeconds: 60 }),
    })
    await alice.client.games.startGame.mutate({ gameId })
    const view = await alice.client.gameplay.getPlayerView.query({ gameId })
    const home = view.galaxy.systems.flatMap((s) => s.planets).find((p) => p.ownerPlayerId === view.player.id)
    Assert.isDefined(home)
    const center = view.buildings.filter((b) => b.planetId === home.id).find((b) => b.type === BuildingType.COMMAND_CENTER)
    Assert.isDefined(center)
    const submit = {
      gameId,
      turn: 1,
      payload: { type: "construction" as const, buildingId: center.id, buildingType: BuildingType.TRADE_CENTER, site: 3 },
    }
    const change = await prepareCutoffCommand(action, alice, submit)
    const before = await readPrivatePlanningState(alice.client, { gameId, turn: 1 })

    // Act
    await using block = await concurrency.blockRowWrites(turnsTable, sql`${turnsTable.gameId} = ${gameId} AND ${turnsTable.turn} = 1`)
    const waiting = Result.tryCatch(change())
    await concurrency.waitForBlockedQuery({ blockedBy: block.pid, command: "select", table: turnsTable, lock: "row" })
    clock.increment({ time: Time.create(60, UnitOfTime.SECONDS) })
    await block.release()
    // Assert
    const outcome = await waiting
    Assert.isTrue(Result.isFailure(outcome))
    expect(outcome.error).toMatchObject({ message: OrderErrorResponses.TURN_NOT_OPEN.message, data: { code: "CONFLICT" } })
    expect(await readPrivatePlanningState(alice.client, { gameId, turn: 1 })).toStrictEqual(before)
  })

  it("should meet CON-0002 When a paid order would exceed a player’s available turn-start credits after other reservations, reject it without altering their existing plans.", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const alice = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await alice.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await alice.client.games.startGame.mutate({ gameId })
    const view = await alice.client.gameplay.getPlayerView.query({ gameId })
    const planets = view.galaxy.systems.flatMap((system) => system.planets)
    const home = planets.find((planet) => planet.ownerPlayerId === view.player.id)
    const colony = planets.filter((planet) => Number(planet.area) >= 3).find((planet) => planet.ownerPlayerId === null)
    Assert.isDefined(home)
    Assert.isDefined(colony)
    await db
      .update(playersTable)
      .set({ creditBalance: 50 })
      .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, view.player.id)))
    await db
      .update(planetsTable)
      .set({ ownerPlayerId: view.player.id })
      .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, colony.id)))
    const [newCenter] = await db
      .insert(buildingsTable)
      .values({ gameId, planetId: colony.id, site: 0, type: BuildingType.COMMAND_CENTER })
      .returning({ id: buildingsTable.id })
    const homeCenter = view.buildings.filter((b) => b.planetId === home.id).find((b) => b.type === BuildingType.COMMAND_CENTER)
    Assert.isDefined(homeCenter)
    Assert.isDefined(newCenter)
    const first = {
      gameId,
      turn: 1,
      payload: { type: "construction" as const, buildingId: homeCenter.id, buildingType: BuildingType.TRADE_CENTER, site: 3 },
    }
    const second = { ...first, payload: { ...first.payload, buildingId: newCenter.id, site: 1 } }
    const { turnProcessor } = await createTurnProcessorStub({ db, clock })

    // Act
    await using insertBlock = await concurrency.blockWrites(ordersTable)
    const homeSubmission = Result.tryCatch(alice.client.gameplay.submitOrder.mutate(first))
    const homeWriter = await concurrency.waitForBlockedQuery({
      blockedBy: insertBlock.pid,
      command: "insert",
      table: ordersTable,
      lock: "table",
    })
    const colonySubmission = Result.tryCatch(alice.client.gameplay.submitOrder.mutate(second))
    await concurrency.waitForBlockedQuery({ blockedBy: homeWriter, command: "select", table: turnsTable, lock: "row" })
    await insertBlock.release()

    // Assert
    expect(Result.isSuccess(await homeSubmission)).toBe(true)
    const outcome = await colonySubmission
    Assert.isTrue(Result.isFailure(outcome))
    expect(outcome.error).toMatchObject({ message: OrderErrorResponses.INSUFFICIENT_CREDITS.message, data: { code: "CONFLICT" } })
    const reserved = await alice.client.gameplay.getPlayerView.query({ gameId })
    expect(reserved.player.creditBalance).toBe(50)
    const { orders } = await readPrivatePlanningState(alice.client, { gameId, turn: 1 })
    expect(orders).toHaveLength(1)
    const [order] = orders
    Assert.isDefined(order)
    expect(order.payload).toStrictEqual(first.payload)

    await alice.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: order.id })
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const funded = await alice.client.gameplay.getPlayerView.query({ gameId })
    expect(funded.player.creditBalance).toBe(60)
    const homeOrder = await alice.client.gameplay.submitOrder.mutate({ ...first, turn: 2 })
    await alice.client.gameplay.submitOrder.mutate({ ...second, turn: 2 })
    const both = await readPrivatePlanningState(alice.client, { gameId, turn: 2 })
    expect(both.orders).toHaveLength(2)
    await alice.client.gameplay.cancelOrder.mutate({ gameId, turn: 2, orderId: homeOrder.id })
    const remaining = await readPrivatePlanningState(alice.client, { gameId, turn: 2 })
    expect(remaining.orders).toStrictEqual(both.orders.filter((order) => order.id !== homeOrder.id))
    await alice.client.gameplay.submitOrder.mutate({ ...first, turn: 2 })
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 2, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const settled = await alice.client.gameplay.getPlayerView.query({ gameId })
    expect(settled.player.creditBalance).toBe(10)
    expect((await readPrivatePlanningState(alice.client, { gameId, turn: 3 })).orders).toStrictEqual([])
    expect(settled.buildings).toStrictEqual(
      expect.arrayContaining([
        expect.objectContaining({ planetId: home.id, site: 3, type: "TRADE_CENTER" }),
        expect.objectContaining({ planetId: colony.id, site: 1, type: "TRADE_CENTER" }),
      ]),
    )
  })
})

async function prepareCutoffCommand(
  action: "submit" | "cancel",
  player: AuthenticatedApiClient,
  submit: SubmitOrder,
): Promise<() => Promise<unknown>> {
  if (action === "submit") {
    return async () => await player.client.gameplay.submitOrder.mutate(submit)
  }
  const order = await player.client.gameplay.submitOrder.mutate(submit)
  return async () => await player.client.gameplay.cancelOrder.mutate({ gameId: submit.gameId, turn: submit.turn, orderId: order.id })
}
