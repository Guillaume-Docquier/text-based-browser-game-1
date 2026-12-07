import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { describe, expect, it, vi } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import type { NotificationHandlers } from "#lib/db/PostgresNotificationListener.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { interceptNotifications } from "#testing/interceptNotifications.ts"
import { readPrivatePlanningState, subscribeToPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { subscribeToTurnState } from "#testing/readTurnState.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"

describe("private planning state", () => {
  it("should authenticate private commands and subscriptions, and accepts only complete player choices", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const owner = await server.createClient({ authenticated: true })
    const stranger = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await owner.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await owner.client.games.startGame.mutate({ gameId })
    const target = { gameId, turn: 1 }
    const view = await owner.client.gameplay.getPlayerView.query({ gameId })
    const center = view.buildings.find((building) => building.type === "COMMAND_CENTER")
    Assert.isDefined(center)
    const payload = { type: "construction", buildingId: center.id, buildingType: "MINE", site: 3 } as const
    const submit = owner.client.gameplay.submitOrder.mutate
    const priced = { ...payload, cost: 0 }
    const forged = { ...target, payload, playerId: stranger.account.id }

    // Act & Assert
    await expect(submit(forged)).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
    await expect(submit({ ...target, payload: priced })).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
    await expect(stranger.client.gameplay.submitOrder.mutate({ ...target, payload })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
    await expect(readPrivatePlanningState(stranger.client, target)).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
    await expect(submit({ ...target, turn: 2, payload })).rejects.toMatchErrorResponse(OrderErrorResponses.TURN_NOT_OPEN)
    expect((await readPrivatePlanningState(owner.client, target)).orders).toStrictEqual([])
    const order = await submit({ ...target, payload })
    expect(order).toStrictEqual({ ...target, playerId: view.player.id, id: expect.any(String), payload })
    await expect(submit({ ...target, payload })).rejects.toMatchErrorResponse(OrderErrorResponses.BUILDING_RESERVED)
    expect(await readPrivatePlanningState(owner.client, target)).toStrictEqual({
      ...target,
      playerId: view.player.id,
      orders: [order],
      settings: { mineOutputs: [] },
    })
    expect(await owner.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(view)
    expect(view).not.toHaveProperty("constructionOrders")
    expect(view).not.toHaveProperty("availableCredits")
    expect(view).not.toHaveProperty("mineOutputs")
    for (const ship of view.ships) {
      expect(ship).not.toHaveProperty("order")
    }
  })

  it("should update only the issuing player's tabs and recovers private settings on reconnect and rollover", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const services = await createApiStub({ db })
    using server = new ApiServer(services)
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await alice.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 2, nbSeats: 2 }),
    })
    await bob.client.games.join.mutate({ gameId })
    await alice.client.games.startGame.mutate({ gameId })
    const target = { gameId, turn: 1 }
    const view = await alice.client.gameplay.getPlayerView.query({ gameId })
    const home = view.galaxy.systems.flatMap(({ planets }) => planets).find((planet) => planet.ownerPlayerId === view.player.id)
    Assert.isDefined(home)
    const center = view.buildings.filter((building) => building.planetId === home.id).find((building) => building.type === "COMMAND_CENTER")
    Assert.isDefined(center)
    const payload = { type: "construction", buildingId: center.id, buildingType: "MINE", site: 3 } as const
    const bobView = await bob.client.gameplay.getPlayerView.query({ gameId })
    const bobHome = bobView.galaxy.systems.flatMap(({ planets }) => planets).find((planet) => planet.ownerPlayerId === bobView.player.id)
    Assert.isDefined(bobHome)
    const bobCenter = bobView.buildings
      .filter((building) => building.planetId === bobHome.id)
      .find((building) => building.type === "COMMAND_CENTER")
    Assert.isDefined(bobCenter)
    using publicState = subscribeToTurnState(bob.client, gameId)
    await publicState.next()
    using opponent = subscribeToPrivatePlanningState(bob.client, target)
    const emptyOpponent = await opponent.next()
    using first = subscribeToPrivatePlanningState(alice.client, target)
    const initial = await first.next()
    using second = subscribeToPrivatePlanningState(alice.client, target)
    await second.next()
    await first.next()
    using privateReads = vi.spyOn(services.gameplayRepository, "getPrivatePlanningState")
    using publicReads = vi.spyOn(services.gameplayRepository, "getTurnState")

    // Act & Assert
    await bob.client.gameplay.updateReadiness.mutate({ ...target, isReady: true })
    await publicState.next()
    expect(privateReads.mock.calls).toHaveLength(0)
    publicReads.mockClear()
    const order = await alice.client.gameplay.submitOrder.mutate({ ...target, payload })
    const accepted = { ...initial, orders: [order] }
    expect(await first.next()).toStrictEqual(accepted)
    expect(await second.next()).toStrictEqual(accepted)
    await expect(bob.client.gameplay.cancelOrder.mutate({ ...target, orderId: order.id })).rejects.toMatchErrorResponse(
      OrderErrorResponses.ORDER_NOT_FOUND,
    )
    await expect(bob.client.gameplay.submitOrder.mutate({ ...target, payload })).rejects.toMatchErrorResponse(
      OrderErrorResponses.BUILDING_UNAVAILABLE,
    )
    expect(privateReads.mock.calls.every(([scope]) => scope.playerId === initial.playerId)).toBe(true)
    expect(publicReads.mock.calls).toHaveLength(0)
    const bobOrder = await bob.client.gameplay.submitOrder.mutate({ ...target, payload: { ...payload, buildingId: bobCenter.id } })
    expect(await opponent.next()).toStrictEqual({ ...emptyOpponent, orders: [bobOrder] })
    await bob.client.gameplay.cancelOrder.mutate({ ...target, orderId: bobOrder.id })
    expect(await opponent.next()).toStrictEqual(emptyOpponent)
    expect(await readPrivatePlanningState(bob.client, target)).toStrictEqual(emptyOpponent)
    expect(await alice.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(view)
    expect(await readPrivatePlanningState(alice.client, target)).toStrictEqual(accepted)
    await alice.client.gameplay.cancelOrder.mutate({ ...target, orderId: order.id })
    await expect.poll(first.next).toStrictEqual(initial)
    await expect.poll(second.next).toStrictEqual(initial)
    await alice.client.gameplay.submitOrder.mutate({ ...target, payload })
    await alice.client.gameplay.updateReadiness.mutate({ ...target, isReady: true })
    const { turnProcessor } = await createTurnProcessorStub({ db })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    await expect(readPrivatePlanningState(alice.client, target)).rejects.toMatchObject({ data: { code: "NOT_FOUND" } })

    const next = { ...target, turn: 2 }
    const settled = await alice.client.gameplay.getPlayerView.query({ gameId })
    const mine = settled.buildings.filter((building) => building.planetId === center.planetId).find((building) => building.type === "MINE")
    Assert.isDefined(mine)
    const mineId = mine.id
    {
      using stream = subscribeToPrivatePlanningState(alice.client, next)
      const state = await stream.next()
      expect(state.orders).toStrictEqual([])
      expect(state.settings.mineOutputs).toStrictEqual([{ mineId, output: "owner" }])
      await alice.client.gameplay.setMineOutput.mutate({ ...next, mineId, output: "public" })
      expect((await stream.next()).settings.mineOutputs).toStrictEqual([{ mineId, output: "public" }])
    }
    await expect(bob.client.gameplay.setMineOutput.mutate({ ...next, mineId, output: "owner" })).rejects.toMatchObject({
      data: { code: "FORBIDDEN" },
    })
    expect((await readPrivatePlanningState(alice.client, next)).settings.mineOutputs).toStrictEqual([{ mineId, output: "public" }])
    expect((await readPrivatePlanningState(bob.client, next)).settings.mineOutputs).toStrictEqual([])
    expect(await alice.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(settled)
    await alice.client.gameplay.updateReadiness.mutate({ ...next, isReady: true })
    await bob.client.gameplay.updateReadiness.mutate({ ...next, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    expect((await readPrivatePlanningState(alice.client, { gameId, turn: 3 })).settings.mineOutputs).toStrictEqual([
      { mineId, output: "public" },
    ])
  })

  it("should recover a missed committed change when the private notification listener reconnects", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const registered = Promise.withResolvers<NotificationHandlers>()
    const services = await createApiStub({
      db,
      notificationListener: interceptNotifications(db.notificationListener, "private_planning_changed", (_channel, handlers) =>
        registered.resolve(handlers),
      ),
    })
    using server = new ApiServer(services)
    const player = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await player.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await player.client.games.startGame.mutate({ gameId })
    const view = await player.client.gameplay.getPlayerView.query({ gameId })
    const center = view.buildings.find((building) => building.type === "COMMAND_CENTER")
    Assert.isDefined(center)
    const target = { gameId, turn: 1 }
    const notifications = await registered.promise
    notifications.onReady()
    using stream = subscribeToPrivatePlanningState(player.client, target)
    const initial = await stream.next()

    // Act
    const order = await player.client.gameplay.submitOrder.mutate({
      ...target,
      payload: { type: "construction", buildingType: "MINE", buildingId: center.id, site: 3 },
    })
    notifications.onReady()

    // Assert
    expect(await stream.next()).toStrictEqual({ ...initial, orders: [order] })
  })
})
