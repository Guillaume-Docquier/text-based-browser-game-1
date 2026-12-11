import { Assert, branded, Datetime, Logger, Result, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { OrderId, OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { GetPlayerViewError, GetPlayerViewErrorResponses } from "#api/gameplay/getPlayerView.error.ts"
import { UpdateReadinessError, UpdateReadinessErrorResponses } from "#api/gameplay/updateReadiness.error.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import type { NotificationHandlers, NotificationListener } from "#lib/db/PostgresNotificationListener.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readOrders, readTurnState, subscribeToOrders, subscribeToTurnState } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { TurnsRepository } from "#turn-processing/turns.repository.ts"
import { CancelOrderError, CancelOrderErrorResponses } from "./cancelOrder.error.ts"
import { GetOrdersError, GetOrdersErrorResponses } from "./getOrders.error.ts"
import { GetTurnStateError, GetTurnStateErrorResponses } from "./getTurnState.error.ts"
import type { SubmitOrderCommand } from "./submitOrder.command.ts"
import { SubmitOrderError, SubmitOrderErrorResponses } from "./submitOrder.error.ts"

async function startGame(player: AuthenticatedApiClient, opponent?: AuthenticatedApiClient): Promise<GameId> {
  const { createdGameId: gameId } = await player.client.games.create.mutate({
    configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
  })
  await opponent?.client.games.join.mutate({ gameId })
  await player.client.games.startGame.mutate({ gameId })
  return gameId
}

function claimPlanet(gameId: GameId): Extract<SubmitOrderCommand, { type: typeof OrderType.CLAIM_PLANET }> {
  return { gameId, turn: TurnNumber.create(1), type: OrderType.CLAIM_PLANET, shipId: ShipId.create() }
}

describe("gameplay.router", () => {
  it("should reject all gameplay routes when the authenticated player has not joined the game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const creator = await apiServer.createClient({ authenticated: true })
    const nonPlayer = await apiServer.createClient({ authenticated: true })

    const { createdGameId } = await creator.client.games.create.mutate({ configuration: createGameConfigurationStub() })

    // Act & Assert
    const expectedError = { data: { code: "FORBIDDEN" } }
    await expect(readOrders(nonPlayer.client, createdGameId)).rejects.toMatchObject(expectedError)
    await expect(nonPlayer.client.gameplay.submitOrder.mutate(claimPlanet(createdGameId))).rejects.toMatchObject(expectedError)
    await expect(
      nonPlayer.client.gameplay.cancelOrder.mutate({ gameId: createdGameId, turn: 1, orderId: OrderId.create() }),
    ).rejects.toMatchObject(expectedError)
    await expect(readTurnState(nonPlayer.client, createdGameId)).rejects.toMatchObject(expectedError)
    await expect(nonPlayer.client.gameplay.getPlayerView.query({ gameId: createdGameId })).rejects.toMatchObject(expectedError)
    await expect(nonPlayer.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })).rejects.toMatchObject(
      expectedError,
    )
  })

  it("should refresh subscribers after notifications resume with a change missed during the gap", async () => {
    // Arrange
    const registeredNotificationHandlers = Promise.withResolvers<NotificationHandlers>()
    const notificationListener: NotificationListener = {
      listen: (_channel, handlers) => {
        registeredNotificationHandlers.resolve(handlers)
      },
    }

    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db, notificationListener }))
    const alice = await apiServer.createClient({ authenticated: true })
    const bob = await apiServer.createClient({ authenticated: true })

    const { createdGameId } = await alice.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await bob.client.games.join.mutate({ gameId: createdGameId })
    await alice.client.games.startGame.mutate({ gameId: createdGameId })

    const notificationHandlers = await registeredNotificationHandlers.promise
    using aliceStream = subscribeToTurnState(alice.client, createdGameId)
    using bobStream = subscribeToTurnState(bob.client, createdGameId)
    notificationHandlers.onReady()
    const [aliceInitialTurnState, bobInitialTurnState] = await Promise.all([aliceStream.next(), bobStream.next()])

    // Act
    await alice.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })
    notificationHandlers.onReady()

    // Assert
    const expectedTurnState = {
      ...aliceInitialTurnState,
      readinessByPlayerId: { [alice.account.id]: true, [bob.account.id]: false },
    }
    expect(bobInitialTurnState).toStrictEqual<typeof aliceInitialTurnState>(aliceInitialTurnState)
    await expect.poll(aliceStream.next).toStrictEqual<typeof aliceInitialTurnState>(expectedTurnState)
    await expect.poll(bobStream.next).toStrictEqual<typeof aliceInitialTurnState>(expectedTurnState)
  })

  describe("building construction", () => {
    it("should persist private orders, releases canceled capacity, and resolves only the retained construction", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const player = await apiServer.createClient({ authenticated: true })
      const opponent = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player, opponent)
      const before = await player.client.gameplay.getPlayerView.query({ gameId })
      const planet = before.galaxy.systems.flatMap((system) => system.planets).find((planet) => planet.ownerPlayerId === before.player.id)
      Assert.isDefined(planet)
      const order = { gameId, turn: 1, type: OrderType.BUILD_STRUCTURE, planetId: planet.id, area: 3, buildingType: BuildingType.MINE }
      const { turnProcessor } = await createTurnProcessorStub({ db, clock })

      // Act & Assert
      await player.client.gameplay.submitOrder.mutate(order)
      const pending = await readOrders(player.client, gameId)
      expect(pending.orders).toStrictEqual([{ ...order, playerId: player.account.id, id: expect.any(String) }])
      expect(await readOrders(opponent.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
      expect((await opponent.client.gameplay.getPlayerView.query({ gameId })).buildings).toStrictEqual(before.buildings)
      expect((await player.client.gameplay.getPlayerView.query({ gameId })).player.credits).toBe(100)
      await expect(player.client.gameplay.submitOrder.mutate({ ...order, area: 4 })).rejects.toMatchObject({
        message: "All construction capacity on this planet has been used this turn.",
      })
      const orderId = OrderIdSchema.parse(pending.orders[0]?.id)
      await opponent.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId })
      expect(await readOrders(player.client, gameId)).toStrictEqual(pending)
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      await expect(player.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId })).rejects.toMatchObject({
        message: "Cancel readiness before changing orders.",
      })
      await expect(player.client.gameplay.submitOrder.mutate({ ...order, area: 4 })).rejects.toMatchObject({
        message: "Cancel readiness before changing orders.",
      })
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: false })
      await player.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId })
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
      await player.client.gameplay.submitOrder.mutate({ ...order, area: 4, buildingType: BuildingType.REFINERY })
      const retained = await readOrders(player.client, gameId)
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      await opponent.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      const after = await player.client.gameplay.getPlayerView.query({ gameId })
      expect(after.turn).toBe(2)
      expect(after.player.credits).toBe(93)
      expect(after.buildings).toStrictEqual(
        expect.arrayContaining([
          ...before.buildings,
          { id: retained.orders[0]?.id, planetId: planet.id, area: 4, type: BuildingType.REFINERY },
        ]),
      )
      expect(after.buildings).toHaveLength(before.buildings.length + 1)
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 2, orders: [] })
      expect((await opponent.client.gameplay.getPlayerView.query({ gameId })).buildings).toStrictEqual(after.buildings)
      await player.client.gameplay.submitOrder.mutate({ ...order, turn: 2 })
      expect((await readOrders(player.client, gameId)).orders).toHaveLength(1)
    })

    it("should reject command centers, foreign planets, occupied areas, and areas outside the surface", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const opponent = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player, opponent)
      const view = await player.client.gameplay.getPlayerView.query({ gameId })
      const planets = view.galaxy.systems.flatMap((system) => system.planets)
      const own = planets.find((planet) => planet.ownerPlayerId === view.player.id)
      const opponentId = PlayerIdSchema.parse(opponent.account.id)
      const foreign = planets.find((planet) => planet.ownerPlayerId === opponentId)
      Assert.isDefined(own)
      Assert.isDefined(foreign)
      const order = { gameId, turn: 1, type: OrderType.BUILD_STRUCTURE, planetId: own.id, area: 2, buildingType: BuildingType.MINE }
      // Act & Assert
      await expect(
        player.client.gameplay.submitOrder.mutate({ ...order, buildingType: BuildingType.COMMAND_CENTER }),
      ).rejects.toMatchObject({ message: "A Command Center cannot be built with a build order." })
      await expect(player.client.gameplay.submitOrder.mutate({ ...order, planetId: foreign.id })).rejects.toMatchObject({
        message: "You must own this planet to build here.",
      })
      await expect(player.client.gameplay.submitOrder.mutate({ ...order, area: 1 })).rejects.toMatchObject({
        message: "This area already has a building or a build order.",
      })
      await expect(player.client.gameplay.submitOrder.mutate({ ...order, area: own.area + 1 })).rejects.toMatchObject({
        message: "This area does not exist on the planet.",
      })
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
    })
  })

  describe("submitOrder", () => {
    it("should accept a valid payload and add the order to the player's order list", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      const order = claimPlanet(gameId)

      // Act
      await player.client.gameplay.submitOrder.mutate(order)

      // Assert
      expect(await readOrders(player.client, gameId)).toStrictEqual({
        turn: 1,
        orders: [{ ...order, playerId: player.account.id, id: expect.any(String) }],
      })
    })

    it("should assign the order ID and player ID when the client supplies its own", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const opponent = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player, opponent)
      const order = claimPlanet(gameId)
      const submission = { ...order, id: OrderId.create(), playerId: opponent.account.id }

      // Act
      await player.client.gameplay.submitOrder.mutate(submission)

      // Assert
      const snapshot = await readOrders(player.client, gameId)
      const id = OrderIdSchema.parse(snapshot.orders[0]?.id)
      expect(id).not.toBe(submission.id)
      expect(snapshot).toStrictEqual({ turn: 1, orders: [{ ...order, id, playerId: player.account.id }] })
    })

    it("should reject an invalid payload without adding an order", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)

      // Act
      const result = player.client.gameplay.submitOrder.mutate({ ...claimPlanet(gameId), shipId: "invalid" })

      // Assert
      await expect(result).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
    })

    it("should reject an anonymous request", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const { client } = await apiServer.createClient({ authenticated: false })

      // Act
      const result = client.gameplay.submitOrder.mutate(claimPlanet(branded<GameId>(1)))

      // Assert
      await expect(result).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
    })

    it("should reject the request when the player is ready", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const opponent = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player, opponent)
      const order = claimPlanet(gameId)
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

      // Act
      const result = player.client.gameplay.submitOrder.mutate(order)

      // Assert
      await expect(result).rejects.toMatchErrorResponse(SubmitOrderErrorResponses[SubmitOrderError.PLAYER_READY])
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
    })

    it("should reject the request for the wrong turn", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      const order = claimPlanet(gameId)

      // Act
      const result = player.client.gameplay.submitOrder.mutate({ ...order, turn: 2 })

      // Assert
      await expect(result).rejects.toMatchErrorResponse(SubmitOrderErrorResponses[SubmitOrderError.TURN_NOT_OPEN])
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
    })

    it("should reject the request after the turn closes", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      const order = claimPlanet(gameId)
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

      // Act
      const result = player.client.gameplay.submitOrder.mutate(order)

      // Assert
      await expect(result).rejects.toMatchErrorResponse(SubmitOrderErrorResponses[SubmitOrderError.TURN_NOT_OPEN])
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
    })
  })

  describe("cancelOrder", () => {
    it("should remove an existing order from the player's order list", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const initial = await readOrders(player.client, gameId)
      const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
      const cancel = { gameId, turn: 1, orderId }
      const retained = claimPlanet(gameId)
      await player.client.gameplay.submitOrder.mutate(retained)

      // Act
      await player.client.gameplay.cancelOrder.mutate(cancel)

      // Assert
      expect(await readOrders(player.client, gameId)).toStrictEqual({
        turn: 1,
        orders: [{ ...retained, playerId: player.account.id, id: expect.any(String) }],
      })
    })

    it("should not cancel other players' orders", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const alice = await apiServer.createClient({ authenticated: true })
      const bob = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(alice, bob)

      await alice.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const aliceOrdersBefore = await readOrders(alice.client, gameId)
      Assert.isDefined(aliceOrdersBefore.orders[0])

      await bob.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const bobOrdersBefore = await readOrders(bob.client, gameId)
      Assert.isDefined(bobOrdersBefore.orders[0])

      const bobOrder = {
        gameId,
        turn: 1,
        orderId: bobOrdersBefore.orders[0].id,
      }

      // Act
      await alice.client.gameplay.cancelOrder.mutate(bobOrder)

      // Assert
      expect(await readOrders(alice.client, gameId)).toStrictEqual(aliceOrdersBefore)
      expect(await readOrders(bob.client, gameId)).toStrictEqual(bobOrdersBefore)
    })

    it("should succeed when no order has the requested ID", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const initial = await readOrders(player.client, gameId)

      // Act
      const result = await player.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: OrderId.create() })

      // Assert
      expect(result).toBeUndefined()
      expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
    })

    it("should succeed when the player cancels the same order twice", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const initial = await readOrders(player.client, gameId)
      const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
      const cancel = { gameId, turn: 1, orderId }
      await player.client.gameplay.cancelOrder.mutate(cancel)

      // Act
      const result = await player.client.gameplay.cancelOrder.mutate(cancel)

      // Assert
      expect(result).toBeUndefined()
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
    })

    it("should reject a malformed ID", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)

      // Act
      const result = player.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: "invalid" })

      // Assert
      await expect(result).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
    })

    it("should reject an anonymous request", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const { client } = await apiServer.createClient({ authenticated: false })

      // Act
      const result = client.gameplay.cancelOrder.mutate({ gameId: 1, turn: 1, orderId: OrderId.create() })

      // Assert
      await expect(result).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
    })

    it("should reject the request when the player is ready", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const opponent = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player, opponent)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const initial = await readOrders(player.client, gameId)
      const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
      const cancel = { gameId, turn: 1, orderId }
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

      // Act
      const result = player.client.gameplay.cancelOrder.mutate(cancel)

      // Assert
      await expect(result).rejects.toMatchErrorResponse(CancelOrderErrorResponses[CancelOrderError.PLAYER_READY])
      expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
    })

    it("should reject the request for the wrong turn", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const initial = await readOrders(player.client, gameId)
      const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
      const cancel = { gameId, turn: 1, orderId }

      // Act
      const result = player.client.gameplay.cancelOrder.mutate({ ...cancel, turn: 2 })

      // Assert
      await expect(result).rejects.toMatchErrorResponse(CancelOrderErrorResponses[CancelOrderError.TURN_NOT_OPEN])
      expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
    })

    it("should reject the request after the turn closes", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const initial = await readOrders(player.client, gameId)
      const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
      const cancel = { gameId, turn: 1, orderId }
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

      // Act
      const result = player.client.gameplay.cancelOrder.mutate(cancel)

      // Assert
      await expect(result).rejects.toMatchErrorResponse(CancelOrderErrorResponses[CancelOrderError.TURN_NOT_OPEN])
      expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
    })
  })

  describe("orders", () => {
    it("should send the player's current order list on connection", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const opponent = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player, opponent)
      const order = claimPlanet(gameId)
      await player.client.gameplay.submitOrder.mutate(order)
      await opponent.client.gameplay.submitOrder.mutate(claimPlanet(gameId))

      // Act
      using stream = subscribeToOrders(player.client, gameId)
      const initial = await stream.next()

      // Assert
      expect(initial).toStrictEqual({ turn: 1, orders: [{ ...order, playerId: player.account.id, id: expect.any(String) }] })
    })

    it("should send the updated list to a connected subscriber when the player submits an order", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      const order = claimPlanet(gameId)
      using stream = subscribeToOrders(player.client, gameId)
      const initial = await stream.next()

      // Act
      await player.client.gameplay.submitOrder.mutate(order)
      const updated = await stream.next()

      // Assert
      expect(initial.orders).toHaveLength(1)
      expect(updated).toStrictEqual({
        turn: 1,
        orders: expect.arrayContaining([...initial.orders, { ...order, playerId: player.account.id, id: expect.any(String) }]),
      })
      expect(updated.orders).toHaveLength(2)
    })

    it("should send the updated list to a connected subscriber when the player cancels an order", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      using stream = subscribeToOrders(player.client, gameId)
      const initial = await stream.next()
      const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
      const cancel = { gameId, turn: 1, orderId }

      // Act
      await player.client.gameplay.cancelOrder.mutate(cancel)
      const updated = await stream.next()

      // Assert
      expect(updated).toStrictEqual({ turn: 1, orders: [] })
    })

    it("should send the current list to a connected subscriber when the turn completes", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(claimPlanet(gameId))
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      const { turnProcessor } = await createTurnProcessorStub({ db })
      using stream = subscribeToOrders(player.client, gameId)
      const initial = await stream.next()

      // Act
      const result = await turnProcessor.processNextDueTurn()

      // Assert
      expect(result).toBe("processed")
      expect(initial.turn).toBe(1)
      expect(initial.orders).toHaveLength(1)
      expect(await stream.next()).toStrictEqual({ turn: 2, orders: [] })
    })

    it("should reject an anonymous subscription", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const { client } = await apiServer.createClient({ authenticated: false })

      // Act
      const result = readOrders(client, branded<GameId>(1))

      // Assert
      await expect(result).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
    })

    it("should report a missing turn when a member subscribes before game start", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const { createdGameId } = await player.client.games.create.mutate({ configuration: createGameConfigurationStub() })

      // Act
      const result = readOrders(player.client, createdGameId)

      // Assert
      await expect(result).rejects.toMatchErrorResponse(GetOrdersErrorResponses[GetOrdersError.TURN_NOT_FOUND])
    })
  })

  describe("getPlayerView", () => {
    it("should report a missing Turn for a member of an unstarted game", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const { createdGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })

      // Act
      const playerView = player.client.gameplay.getPlayerView.query({ gameId: createdGameId })

      // Assert
      await expect(playerView).rejects.toMatchErrorResponse(GetPlayerViewErrorResponses[GetPlayerViewError.TURN_NOT_FOUND])
      await expect(readTurnState(player.client, createdGameId)).rejects.toMatchErrorResponse(
        GetTurnStateErrorResponses[GetTurnStateError.TURN_NOT_FOUND],
      )
    })

    it("should get the authenticated player's state for a started game", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const player = await apiServer.createClient({ authenticated: true })

      const gameConfiguration = createGameConfigurationStub()
      const { createdGameId } = await player.client.games.create.mutate({ configuration: gameConfiguration })

      await player.client.games.startGame.mutate({ gameId: createdGameId })

      // Act
      const getPlayerViewResult = await player.client.gameplay.getPlayerView.query({ gameId: createdGameId })
      const turnState = await readTurnState(player.client, createdGameId)

      // Assert
      expect(getPlayerViewResult).toStrictEqual<typeof getPlayerViewResult>({
        gameId: createdGameId,
        player: { id: branded(player.account.id), color: PlayerColor.TURQUOISE, credits: branded(100) },
        opponents: {},
        buildings: [
          expect.objectContaining({ type: BuildingType.COMMAND_CENTER, area: 1 }),
          expect.objectContaining({ type: BuildingType.TRADE_CENTER, area: 2 }),
        ],
        galaxy: expect.any(Object), // INTENT: Verified by the snapshot test
        turn: TurnNumber.create(1),
      })
      expect(turnState).toStrictEqual<typeof turnState>({
        turn: TurnNumber.create(1),
        readinessByPlayerId: { [player.account.id]: false },
        turnStatus: TurnStatus.COLLECTING_ACTIONS,
        turnEndsAt: Datetime.increment({
          date: clock.now(),
          time: Time.create(gameConfiguration.turnIntervalSeconds, UnitOfTime.SECONDS),
        }).toISOString(),
      })
    })

    it("should expose all player colors and only the requesting player's credits", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const firstOpponent = await apiServer.createClient({ authenticated: true })
      const secondOpponent = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: 3 }),
      })
      await firstOpponent.client.games.join.mutate({ gameId: createdGameId })
      await secondOpponent.client.games.join.mutate({ gameId: createdGameId })

      await creator.client.games.startGame.mutate({ gameId: createdGameId })

      // Act
      const playerView = await creator.client.gameplay.getPlayerView.query({ gameId: createdGameId })
      const opponentView = await firstOpponent.client.gameplay.getPlayerView.query({ gameId: createdGameId })

      // Assert
      expect(playerView.player).toStrictEqual({ id: creator.account.id, color: PlayerColor.TURQUOISE, credits: 100 })
      expect(opponentView.player.credits).toBe(100)
      expect(opponentView.opponents[playerView.player.id]).toStrictEqual({ id: creator.account.id, color: PlayerColor.TURQUOISE })
      expect(playerView.opponents).toStrictEqual({
        [firstOpponent.account.id]: { id: firstOpponent.account.id, color: PlayerColor.PINK },
        [secondOpponent.account.id]: { id: secondOpponent.account.id, color: PlayerColor.YELLOW },
      })
    })

    it("should persist a command center on area 1 and a trade center on area 2 of each home planet across API sessions", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using firstServer = new ApiServer(await createApiStub({ db }))
      using secondServer = new ApiServer(await createApiStub({ db }))
      const creator = await firstServer.createClient({ authenticated: true })
      const opponent = await secondServer.createClient({ authenticated: true })
      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: 2, mapGenerationSeed: 1234 }),
      })
      const game = { gameId: createdGameId }
      await opponent.client.games.join.mutate(game)

      // Act
      await creator.client.games.startGame.mutate(game)
      const view = await creator.client.gameplay.getPlayerView.query(game)
      const reopened = await opponent.client.gameplay.getPlayerView.query(game)

      // Assert
      const homePlanets = view.galaxy.systems.flatMap(({ planets }) => planets).filter(({ ownerPlayerId }) => ownerPlayerId !== null)
      expect(homePlanets).toHaveLength(2)
      expect(view.buildings).toHaveLength(4)
      for (const planet of homePlanets) {
        expect(view.buildings.filter(({ planetId }) => planetId === planet.id)).toStrictEqual([
          { id: expect.any(String), planetId: planet.id, type: BuildingType.COMMAND_CENTER, area: 1 },
          { id: expect.any(String), planetId: planet.id, type: BuildingType.TRADE_CENTER, area: 2 },
        ])
      }
      expect(new Set(view.buildings.map(({ id }) => id)).size).toBe(4)
      expect(reopened.buildings).toStrictEqual(view.buildings)
    })

    it("should reject invalid game ids", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })

      // Act
      // @ts-expect-error Testing runtime input parsing with an invalid game id
      const getPlayerView = player.client.gameplay.getPlayerView.query({ gameId: "not-a-game-id" })

      // Assert
      await expect(getPlayerView).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
    })

    it("should reject anonymous game state reads", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const anonymous = await apiServer.createClient({ authenticated: false })

      // Act
      const getPlayerView = anonymous.client.gameplay.getPlayerView.query({ gameId: 1 })

      // Assert
      await expect(getPlayerView).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
    })
  })

  // INTENT: This test suite is often failing, but only in the CI. Not sure if it is hanging or just taking longer. If we get timeouts on a 20s budget, this is definitely hanging and there's an issue running on the CI that we should address.
  describe("updateReadiness", { timeout: 20_000 }, () => {
    it.each([true, false])("should set the player readiness to %s", async (isReady) => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const player = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })
      await player.client.games.join.mutate({ gameId: createdGameId })

      await creator.client.games.startGame.mutate({ gameId: createdGameId })
      const initialTurnState = await readTurnState(creator.client, createdGameId)

      // Act
      await creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: !isReady })
      await creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady })

      // Assert
      const turnState = await readTurnState(creator.client, createdGameId)
      expect(turnState).toStrictEqual<typeof turnState>({
        ...initialTurnState,
        readinessByPlayerId: { [creator.account.id]: isReady, [player.account.id]: false },
      })
    })

    it("should close the turn and submit for processing when all players are ready", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const logger = Logger.get()
      const clock = new ControlledClock()
      const turnsRepository = new TurnsRepository({ db, logger })

      const apiServices = await createApiStub({ db, clock })
      using apiServer = new ApiServer(apiServices)
      const creator = await apiServer.createClient({ authenticated: true })
      const player = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })
      await player.client.games.join.mutate({ gameId: createdGameId })

      await creator.client.games.startGame.mutate({ gameId: createdGameId })
      using stream = subscribeToTurnState(creator.client, createdGameId)
      const initialTurnState = await stream.next()

      // Act
      await player.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })
      const turnStateWithOnePlayerReady = await stream.next()

      await creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })
      const turnStateWithAllPlayersReady = await stream.next()

      // Assert
      expect(turnStateWithOnePlayerReady).toStrictEqual<typeof initialTurnState>({
        ...initialTurnState,
        readinessByPlayerId: { [creator.account.id]: false, [player.account.id]: true },
      })
      expect(turnStateWithAllPlayersReady).toStrictEqual<typeof initialTurnState>({
        ...initialTurnState,
        turnStatus: TurnStatus.AWAITING_PROCESSING,
        readinessByPlayerId: { [creator.account.id]: true, [player.account.id]: true },
      })

      const turnForProcessing = await apiServices.createTransaction(
        async (tx) => await turnsRepository.getNextTurnForProcessing({ since: clock.now() }, tx),
      )
      expect(turnForProcessing).toStrictEqual<typeof turnForProcessing>(
        Result.Success(branded({ gameId: createdGameId, turn: TurnNumber.create(1) })),
      )
    })

    it("should reject readiness for the wrong turn", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })

      await creator.client.games.startGame.mutate({ gameId: createdGameId })
      const initialTurnState = await readTurnState(creator.client, createdGameId)

      // Act
      const updateReadiness = creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 2, isReady: true })

      // Assert
      await expect(updateReadiness).rejects.toMatchErrorResponse(UpdateReadinessErrorResponses[UpdateReadinessError.TURN_NOT_OPEN])
      const turnState = await readTurnState(creator.client, createdGameId)
      expect(turnState).toStrictEqual<typeof turnState>(initialTurnState)
    })

    it("should reject readiness past the deadline", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const creator = await apiServer.createClient({ authenticated: true })

      const turnInterval = Time.create(10, UnitOfTime.SECONDS)
      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({
          mapGenerationSeed: 1234,
          turnIntervalSeconds: Time.in(turnInterval, UnitOfTime.SECONDS),
        }),
      })

      await creator.client.games.startGame.mutate({ gameId: createdGameId })
      const initialTurnState = await readTurnState(creator.client, createdGameId)

      // Act
      clock.increment({ time: turnInterval })
      const updateReadiness = creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })

      // Assert
      await expect(updateReadiness).rejects.toMatchErrorResponse(UpdateReadinessErrorResponses[UpdateReadinessError.TURN_NOT_OPEN])
      const turnState = await readTurnState(creator.client, createdGameId)
      expect(turnState).toStrictEqual<typeof turnState>(initialTurnState)
    })

    it("should reject readiness for players not in the game", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const creator = await apiServer.createClient({ authenticated: true })
      const player = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })

      await creator.client.games.startGame.mutate({ gameId: createdGameId })
      const initialTurnState = await readTurnState(creator.client, createdGameId)

      // Act
      const updateReadiness = player.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })

      // Assert
      await expect(updateReadiness).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
      const turnState = await readTurnState(creator.client, createdGameId)
      expect(turnState).toStrictEqual<typeof turnState>(initialTurnState)
    })
  })
})
