import { Assert, branded, Datetime, Logger, Result, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { OrderId, OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { GetPlayerViewError, GetPlayerViewErrorResponses } from "#api/gameplay/getPlayerView.error.ts"
import { UpdateReadinessError, UpdateReadinessErrorResponses } from "#api/gameplay/updateReadiness.error.ts"
import type { Planet, PlayerView, StarSystem } from "#api/types.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import type { Database } from "#lib/db/createDb.ts"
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

async function startGame(player: AuthenticatedApiClient, opponent?: AuthenticatedApiClient, mapGenerationSeed = 1234): Promise<GameId> {
  const { createdGameId: gameId } = await player.client.games.create.mutate({
    configuration: createGameConfigurationStub({ mapGenerationSeed }),
  })
  await opponent?.client.games.join.mutate({ gameId })
  await player.client.games.startGame.mutate({ gameId })
  return gameId
}

function systemAt(view: PlayerView, coordinates: string): StarSystem {
  const system = view.galaxy.systems.find(({ star }) => star.coordinates === coordinates)
  Assert.isDefined(system)
  return system
}

function homePlanet(view: PlayerView): Planet {
  const home = view.galaxy.systems
    .flatMap(({ planets }) => planets)
    .find((planet) => planet.state === ObservationState.VISIBLE && planet.ownerPlayerId === view.player.id)
  Assert.isDefined(home)
  return home
}

function planetById(view: PlayerView, id: Planet["id"]): Planet {
  const planet = view.galaxy.systems.flatMap(({ planets }) => planets).find((body) => body.id === id)
  Assert.isDefined(planet)
  return planet
}

async function startGameWithTurnProcessor(
  db: Database,
  mapGenerationSeed: number,
  player: AuthenticatedApiClient,
  opponent?: AuthenticatedApiClient,
): Promise<{ gameId: GameId; advanceToTurn: (nextTurn: number) => Promise<void> }> {
  const gameId = await startGame(player, opponent, mapGenerationSeed)
  const { turnProcessor } = await createTurnProcessorStub({ db })

  let turn = 1
  async function advanceToTurn(nextTurn: number): Promise<void> {
    while (turn < nextTurn) {
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
      await opponent?.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      turn++
    }
  }

  return { gameId, advanceToTurn }
}

function claimPlanet(gameId: GameId): Extract<SubmitOrderCommand, { type: typeof OrderType.CLAIM_PLANET }> {
  return { gameId, turn: TurnNumber.create(1), type: OrderType.CLAIM_PLANET, shipId: ShipId.create() }
}

type BuildCommand = Extract<SubmitOrderCommand, { type: typeof OrderType.BUILD_STRUCTURE }>

async function buildMine(player: AuthenticatedApiClient, gameId: GameId): Promise<BuildCommand> {
  const view = await player.client.gameplay.getPlayerView.query({ gameId })
  const home = homePlanet(view)
  return {
    gameId,
    turn: TurnNumber.create(1),
    type: OrderType.BUILD_STRUCTURE,
    planetId: PlanetId.create(home.id),
    area: AreaNumber.create(3),
    buildingType: BuildingType.MINE,
  }
}

async function buildSecondCommandCenter(player: AuthenticatedApiClient, order: BuildCommand, db: Database): Promise<void> {
  await player.client.gameplay.submitOrder.mutate({ ...order, buildingType: BuildingType.COMMAND_CENTER })
  await player.client.gameplay.updateReadiness.mutate({ gameId: order.gameId, turn: order.turn, isReady: true })
  const { turnProcessor } = await createTurnProcessorStub({ db })
  expect(await turnProcessor.processNextDueTurn()).toBe("processed")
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

  describe("submitOrder", () => {
    it("should accept private ship orders only at a completed Shipyard on the player's planet", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const bob = await server.createClient({ authenticated: true })
      const gameId = await startGame(alice, bob)
      const api = alice.client.gameplay
      const { turnProcessor } = await createTurnProcessorStub({ db })
      const construction = { ...(await buildMine(alice, gameId)), buildingType: BuildingType.SHIPYARD }
      await api.submitOrder.mutate(construction)
      const pending = await readOrders(alice.client, gameId)
      const build = { gameId, turn: 1, type: OrderType.BUILD_SHIP, shipType: ShipType.SCOUT }

      // Act & Assert
      await expect(
        api.submitOrder.mutate({ ...build, shipyardId: OrderIdSchema.parse(pending.orders[0]?.id) }),
      ).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.BUILDING_NOT_FOUND)
      await api.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      const view = await api.getPlayerView.query({ gameId })
      const yard = view.buildings.find(({ type }) => type === BuildingType.SHIPYARD)
      const center = view.buildings
        .filter(({ planetId }) => planetId === construction.planetId)
        .find(({ type }) => type === BuildingType.COMMAND_CENTER)
      Assert.isDefined(yard)
      Assert.isDefined(center)
      const order = { ...build, turn: 2, shipyardId: yard.id }
      await expect(api.submitOrder.mutate({ ...order, shipyardId: center.id })).rejects.toMatchErrorResponse(
        SubmitOrderErrorResponses.CANNOT_BUILD_SHIPS,
      )
      await expect(bob.client.gameplay.submitOrder.mutate(order)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.PLANET_NOT_OWNED)
      await api.submitOrder.mutate(order)
      await expect(api.submitOrder.mutate({ ...order, shipType: ShipType.TRANSPORT })).rejects.toMatchErrorResponse(
        SubmitOrderErrorResponses.SHIPYARD_ALREADY_ORDERED,
      )
      expect((await readOrders(alice.client, gameId)).orders).toStrictEqual([
        { ...order, playerId: view.player.id, id: expect.any(String), cost: 10 },
      ])
      expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
    })

    it("should build at two Shipyards alongside construction and let the new ships move next turn", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const gameId = await startGame(alice)
      const api = alice.client.gameplay
      const { turnProcessor } = await createTurnProcessorStub({ db })
      const mine = await buildMine(alice, gameId)
      for (const turn of [1, 2]) {
        await api.submitOrder.mutate({ ...mine, turn, area: turn + 2, buildingType: BuildingType.SHIPYARD })
        await api.updateReadiness.mutate({ gameId, turn, isReady: true })
        expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      }
      const view = await api.getPlayerView.query({ gameId })
      const [first, second] = view.buildings.filter(({ type }) => type === BuildingType.SHIPYARD)
      Assert.isDefined(first)
      Assert.isDefined(second)
      const system = view.galaxy.systems.find(({ planets }) => planets.some(({ id }) => id === mine.planetId))
      Assert.isDefined(system)
      const home = system.planets.find(({ id }) => id === mine.planetId)
      Assert.isDefined(home)
      const colony = { gameId, turn: 3, type: OrderType.BUILD_SHIP, shipyardId: first.id, shipType: ShipType.COLONY }
      const transport = { ...colony, shipyardId: second.id, shipType: ShipType.TRANSPORT }

      // Act & Assert
      expect(view.player.credits).toBe(90)
      await api.submitOrder.mutate({ ...mine, turn: 3, area: 5 })
      await api.submitOrder.mutate(colony)
      await expect(api.submitOrder.mutate({ ...colony, shipyardId: second.id })).rejects.toMatchErrorResponse(
        SubmitOrderErrorResponses.INSUFFICIENT_CREDITS,
      )
      await api.submitOrder.mutate(transport)
      const committed = await readOrders(alice.client, gameId)
      const canceled = committed.orders
        .filter((order) => order.type === OrderType.BUILD_SHIP)
        .find((order) => order.shipyardId === second.id)
      Assert.isDefined(canceled)
      expect(canceled.cost).toBe(20)
      await api.cancelOrder.mutate({ gameId, turn: 3, orderId: canceled.id })
      expect((await readOrders(alice.client, gameId)).orders).toStrictEqual(committed.orders.filter(({ id }) => id !== canceled.id))
      await api.submitOrder.mutate({ ...transport, shipType: ShipType.SCOUT })
      await api.updateReadiness.mutate({ gameId, turn: 3, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")

      const next = await api.getPlayerView.query({ gameId })
      expect(next.player.credits).toBe(90 + 5 - 7 - 50 - 10)
      expect(next.buildings).toContainEqual(expect.objectContaining({ type: BuildingType.MINE, area: 5 }))
      expect(next.ships).toHaveLength(3)
      for (const type of [ShipType.COLONY, ShipType.SCOUT]) {
        const ship = next.ships.find((item) => item.type === type)
        Assert.isDefined(ship)
        expect(ship).toMatchObject({
          ownerPlayerId: view.player.id,
          x: home.x,
          y: home.y,
          navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: mine.planetId }) }),
        })
        await api.submitOrder.mutate({
          gameId,
          turn: 4,
          type: OrderType.MOVE_SHIP,
          shipId: ship.id,
          destination: BodyRef.star({ starId: system.star.id }),
        })
      }
      expect((await readOrders(alice.client, gameId)).orders).toHaveLength(2)
    })

    it("should reject claims on missing, foreign and ineligible ships without reserving an action", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const bob = await server.createClient({ authenticated: true })
      const gameId = await startGame(alice, bob)
      const api = alice.client.gameplay
      const view = await api.getPlayerView.query({ gameId })
      const ship = view.ships.find(({ ownerPlayerId }) => ownerPlayerId === view.player.id)
      const homeSystem = view.galaxy.systems.find(({ planets }) =>
        planets.filter((planet) => planet.state !== ObservationState.UNKNOWN).some((planet) => planet.ownerPlayerId === view.player.id),
      )
      Assert.isDefined(ship)
      Assert.isDefined(homeSystem)
      const claim = { gameId, turn: 1, type: OrderType.CLAIM_PLANET, shipId: ship.id }
      const otherGameId = await startGame(alice)

      // Act & Assert
      await expect(api.submitOrder.mutate({ ...claim, gameId: otherGameId })).rejects.toMatchErrorResponse(
        SubmitOrderErrorResponses.SHIP_NOT_FOUND,
      )
      await expect(bob.client.gameplay.submitOrder.mutate(claim)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_NOT_OWNED)
      await expect(api.submitOrder.mutate(claim)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_MISSING_ABILITY)
      expect((await readOrders(alice.client, gameId)).orders).toStrictEqual([])
      expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
      const move = { ...claim, type: OrderType.MOVE_SHIP, destination: BodyRef.star({ starId: homeSystem.star.id }) }
      await api.submitOrder.mutate(move)
      expect((await readOrders(alice.client, gameId)).orders).toStrictEqual([
        { ...move, id: expect.any(String), playerId: view.player.id, cost: 1 },
      ])
    })

    it("should allow a private claim after arrival, release the ship on cancellation and accept a claim with zero credits available", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const bob = await server.createClient({ authenticated: true })
      const gameId = await startGame(alice, bob)
      const api = alice.client.gameplay
      const { turnProcessor } = await createTurnProcessorStub({ db })
      async function resolve(turn: number): Promise<void> {
        await api.updateReadiness.mutate({ gameId, turn, isReady: true })
        await bob.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
        expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      }

      const construction = { ...(await buildMine(alice, gameId)), buildingType: BuildingType.SHIPYARD }
      await api.submitOrder.mutate(construction)
      await resolve(1)
      const home = await api.getPlayerView.query({ gameId })
      const shipyard = home.buildings.find(({ type }) => type === BuildingType.SHIPYARD)
      const system = home.galaxy.systems.find(({ planets }) => planets.some(({ id }) => id === construction.planetId))
      const planet = system?.planets
        .filter((planet) => planet.state !== ObservationState.UNKNOWN)
        .find((planet) => planet.ownerPlayerId === null)
      Assert.isDefined(shipyard)
      Assert.isDefined(planet)
      const buildColony = { gameId, turn: 2, type: OrderType.BUILD_SHIP, shipyardId: shipyard.id, shipType: ShipType.COLONY }
      await api.submitOrder.mutate(buildColony)
      await resolve(2)
      const ship = (await api.getPlayerView.query({ gameId })).ships.find(({ type }) => type === ShipType.COLONY)
      Assert.isDefined(ship)
      const claim = { gameId, turn: 4, type: OrderType.CLAIM_PLANET, shipId: ship.id }
      const move = { ...claim, type: OrderType.MOVE_SHIP, destination: BodyRef.planet({ planetId: construction.planetId }) }

      // Act & Assert
      const forged = { ...claim, turn: 3, planetId: planet.id }
      await expect(api.submitOrder.mutate(forged)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.PLANET_ALREADY_CLAIMED)
      await api.submitOrder.mutate({ ...construction, buildingType: BuildingType.COMMAND_CENTER, turn: 3, area: 4 })
      await api.submitOrder.mutate({ ...move, turn: 3, destination: BodyRef.planet({ planetId: planet.id }) })
      await expect(api.submitOrder.mutate({ ...claim, turn: 3 })).rejects.toMatchErrorResponse(
        SubmitOrderErrorResponses.SHIP_ALREADY_ORDERED,
      )
      await resolve(3)
      const arrived = await api.getPlayerView.query({ gameId })
      const submission = { ...claim, cost: 99, planetId: construction.planetId }
      await api.submitOrder.mutate(submission)
      const committed = await readOrders(alice.client, gameId)
      expect(committed.orders).toStrictEqual([{ ...claim, id: expect.any(String), playerId: home.player.id, cost: 0 }])
      expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
      await expect(api.submitOrder.mutate(claim)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_ALREADY_ORDERED)
      await expect(api.submitOrder.mutate(move)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_ALREADY_ORDERED)
      expect(await readOrders(alice.client, gameId)).toStrictEqual(committed)
      expect(await api.getPlayerView.query({ gameId })).toStrictEqual(arrived)

      await api.cancelOrder.mutate({ gameId, turn: 4, orderId: OrderIdSchema.parse(committed.orders[0]?.id) })
      await api.submitOrder.mutate(move)
      const replacement = await readOrders(alice.client, gameId)
      expect(replacement.orders).toStrictEqual([{ ...move, id: expect.any(String), playerId: home.player.id, cost: 1 }])
      await api.cancelOrder.mutate({ gameId, turn: 4, orderId: OrderIdSchema.parse(replacement.orders[0]?.id) })
      await resolve(4)
      const next = await api.getPlayerView.query({ gameId })
      expect(next.ships).toStrictEqual(arrived.ships)
      expect(next.galaxy.systems.flatMap(({ planets }) => planets).find(({ id }) => id === planet.id)).toStrictEqual({
        ...planet,
        observedTurn: 5,
      })
      expect(next.buildings).toStrictEqual(arrived.buildings)
      expect(next.player.credits).toBe(50)

      await api.submitOrder.mutate({ ...buildColony, turn: 5 })
      const [reserved] = (await readOrders(alice.client, gameId)).orders
      expect(reserved?.cost).toBe(next.player.credits)
      await api.submitOrder.mutate({ ...claim, turn: 5 })
      const orders = (await readOrders(alice.client, gameId)).orders
      expect(orders).toHaveLength(2)
      expect(orders).toContainEqual(reserved)
      expect(orders).toContainEqual({ ...claim, turn: 5, id: expect.any(String), playerId: home.player.id, cost: 0 })
    })

    it("should keep moves private and release the ship after cancellation", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const bob = await server.createClient({ authenticated: true })
      const gameId = await startGame(alice, bob)
      const api = alice.client.gameplay
      const view = await api.getPlayerView.query({ gameId })
      const ship = view.ships.find((s) => s.ownerPlayerId === view.player.id)
      Assert.isDefined(ship)
      const system = view.galaxy.systems.find((s) =>
        s.planets.filter((planet) => planet.state !== ObservationState.UNKNOWN).some((planet) => planet.ownerPlayerId === view.player.id),
      )
      Assert.isDefined(system)
      const home = system.planets
        .filter((planet) => planet.state !== ObservationState.UNKNOWN)
        .find((planet) => planet.ownerPlayerId === view.player.id)
      Assert.isDefined(home)
      const order = { gameId, turn: 1, shipId: ship.id, type: OrderType.MOVE_SHIP, destination: BodyRef.star({ starId: system.star.id }) }
      const badRequest = { data: { code: "BAD_REQUEST" } }

      // Act & Assert
      await expect(bob.client.gameplay.submitOrder.mutate(order)).rejects.toMatchObject(badRequest)
      await expect(api.submitOrder.mutate({ ...order, shipId: ShipId.create() })).rejects.toMatchObject(badRequest)
      await expect(api.submitOrder.mutate({ ...order, destination: BodyRef.planet({ planetId: home.id }) })).rejects.toMatchObject(
        badRequest,
      )
      await expect(
        api.submitOrder.mutate({ ...order, destination: BodyRef.planet({ planetId: PlanetId.create() }) }),
      ).rejects.toMatchObject(badRequest)
      const forged = { ...order, cost: 99, speed: 99 }
      await api.submitOrder.mutate(forged)
      const committed = await readOrders(alice.client, gameId)
      expect(committed.orders).toStrictEqual([{ ...order, id: expect.any(String), playerId: view.player.id, cost: 1 }])
      expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
      expect((await api.getPlayerView.query({ gameId })).ships).toStrictEqual(view.ships)
      await expect(api.submitOrder.mutate(order)).rejects.toMatchObject(badRequest)
      expect(await readOrders(alice.client, gameId)).toStrictEqual(committed)
      await api.cancelOrder.mutate({ gameId, turn: 1, orderId: OrderIdSchema.parse(committed.orders[0]?.id) })
      await api.submitOrder.mutate(order)
      expect((await readOrders(alice.client, gameId)).orders).toHaveLength(1)
    })

    it("should persist a trip across turns, charge once and accept a new move at the destination star", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const gameId = await startGame(alice)
      const api = alice.client.gameplay
      const view = await api.getPlayerView.query({ gameId })
      const [ship] = view.ships
      Assert.isDefined(ship)
      const sol = view.galaxy.systems.find((s) => s.star.state === ObservationState.EXPLORED)
      Assert.isDefined(sol)
      const [planet] = sol.planets
      Assert.isDefined(planet)
      const distance = Math.hypot(ship.x - sol.star.x, ship.y - sol.star.y)
      const cost = Math.ceil(5 * distance)
      const destination = BodyRef.star({ starId: sol.star.id })
      const order = { gameId, shipId: ship.id, type: OrderType.MOVE_SHIP, destination }
      const { turnProcessor } = await createTurnProcessorStub({ db })
      const turns = Math.ceil(distance / 2)

      // Act & Assert
      await api.submitOrder.mutate({ ...order, turn: 1 })
      for (let turn = 1; turn < turns; turn++) {
        await api.updateReadiness.mutate({ gameId, turn, isReady: true })
        expect(await turnProcessor.processNextDueTurn()).toBe("processed")
        const current = await api.getPlayerView.query({ gameId })
        expect(current.player.credits).toBe(100 + 5 * turn - cost)
        expect(current.ships).toMatchObject([
          {
            id: ship.id,
            x: ship.x + (sol.star.x - ship.x) * ((turn * 2) / distance),
            y: ship.y + (sol.star.y - ship.y) * ((turn * 2) / distance),
            navigation: { destination, turnsTraveled: turn, turnsRequired: turns },
          },
        ])
        await expect(
          api.submitOrder.mutate({ ...order, turn: turn + 1, destination: BodyRef.planet({ planetId: planet.id }) }),
        ).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_IN_TRANSIT)
      }
      await api.updateReadiness.mutate({ gameId, turn: turns, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      const arrival = await api.getPlayerView.query({ gameId })
      expect(arrival.ships).toStrictEqual([
        { ...ship, x: sol.star.x, y: sol.star.y, navigation: NavigationState.stationed({ at: destination }) },
      ])
      const nextDestination = BodyRef.planet({ planetId: planet.id })
      await api.submitOrder.mutate({ ...order, turn: turns + 1, destination: nextDestination })
      await api.updateReadiness.mutate({ gameId, turn: turns + 1, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      const atPlanet = await api.getPlayerView.query({ gameId })
      expect(atPlanet.ships).toStrictEqual([
        { ...ship, x: planet.x, y: planet.y, navigation: NavigationState.stationed({ at: nextDestination }) },
      ])
    })

    it("should accept a valid payload and add the order to the player's order list", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      const order = await buildMine(player, gameId)

      // Act
      await player.client.gameplay.submitOrder.mutate(order)

      // Assert
      expect(await readOrders(player.client, gameId)).toStrictEqual({
        turn: 1,
        orders: [{ ...order, cost: 7, playerId: player.account.id, id: expect.any(String) }],
      })
    })

    it("should reject builds on missing planets, other players' planets and occupied areas", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const opponent = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player, opponent)
      const order = await buildMine(player, gameId)
      const opponentOrder = await buildMine(opponent, gameId)

      // Act & Assert
      const badRequest = { data: { code: "BAD_REQUEST" } }
      await expect(player.client.gameplay.submitOrder.mutate({ ...order, planetId: PlanetId.create() })).rejects.toMatchObject(badRequest)
      await expect(player.client.gameplay.submitOrder.mutate(opponentOrder)).rejects.toMatchObject(badRequest)
      await expect(player.client.gameplay.submitOrder.mutate({ ...order, area: 1 })).rejects.toMatchObject(badRequest)
      expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
    })

    it("should release the reserved area and construction capacity when a build is canceled", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      const order = await buildMine(player, gameId)
      await player.client.gameplay.submitOrder.mutate(order)
      const initial = await readOrders(player.client, gameId)
      const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
      const replacement = { ...order, buildingType: BuildingType.SHIPYARD }

      // Act & Assert
      await expect(player.client.gameplay.submitOrder.mutate({ ...order, area: 4 })).rejects.toMatchObject({
        data: { code: "BAD_REQUEST" },
      })
      expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
      await player.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId })
      await player.client.gameplay.submitOrder.mutate(replacement)
      expect(await readOrders(player.client, gameId)).toStrictEqual({
        turn: 1,
        orders: [{ ...replacement, cost: 10, playerId: player.account.id, id: expect.any(String) }],
      })
    })

    it("should assign the order ID, player ID and cost when the client supplies its own", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const opponent = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player, opponent)
      const order = await buildMine(player, gameId)
      const submission = { ...order, id: OrderId.create(), playerId: opponent.account.id, cost: 1 }

      // Act
      await player.client.gameplay.submitOrder.mutate(submission)

      // Assert
      const snapshot = await readOrders(player.client, gameId)
      const id = OrderIdSchema.parse(snapshot.orders[0]?.id)
      expect(id).not.toBe(submission.id)
      expect(snapshot).toStrictEqual({ turn: 1, orders: [{ ...order, id, playerId: player.account.id, cost: 7 }] })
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
      const order = await buildMine(player, gameId)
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
      const order = await buildMine(player, gameId)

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
      const order = await buildMine(player, gameId)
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
      const mine = await buildMine(player, gameId)
      await buildSecondCommandCenter(player, mine, db)
      const order = { ...mine, turn: 2, area: 4 }
      await player.client.gameplay.submitOrder.mutate(order)
      const initial = await readOrders(player.client, gameId)
      const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
      const cancel = { gameId, turn: 2, orderId }
      const retained = { ...order, area: 5 }
      await player.client.gameplay.submitOrder.mutate(retained)

      // Act
      await player.client.gameplay.cancelOrder.mutate(cancel)

      // Assert
      expect(await readOrders(player.client, gameId)).toStrictEqual({
        turn: 2,
        orders: [{ ...retained, cost: 7, playerId: player.account.id, id: expect.any(String) }],
      })
    })

    it("should not cancel other players' orders", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const alice = await apiServer.createClient({ authenticated: true })
      const bob = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(alice, bob)

      await alice.client.gameplay.submitOrder.mutate(await buildMine(alice, gameId))
      const aliceOrdersBefore = await readOrders(alice.client, gameId)
      Assert.isDefined(aliceOrdersBefore.orders[0])

      await bob.client.gameplay.submitOrder.mutate(await buildMine(bob, gameId))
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
      await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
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
      await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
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
      await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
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
      await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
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
      await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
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
      const order = await buildMine(player, gameId)
      await player.client.gameplay.submitOrder.mutate(order)
      await opponent.client.gameplay.submitOrder.mutate(await buildMine(opponent, gameId))

      // Act
      using stream = subscribeToOrders(player.client, gameId)
      const initial = await stream.next()

      // Assert
      expect(initial).toStrictEqual({ turn: 1, orders: [{ ...order, cost: 7, playerId: player.account.id, id: expect.any(String) }] })
    })

    it("should send the updated list to a connected subscriber when the player submits an order", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      const mine = await buildMine(player, gameId)
      await buildSecondCommandCenter(player, mine, db)
      const order = { ...mine, turn: 2, area: 5 }
      await player.client.gameplay.submitOrder.mutate({ ...order, area: 4 })
      using stream = subscribeToOrders(player.client, gameId)
      const initial = await stream.next()

      // Act
      await player.client.gameplay.submitOrder.mutate(order)
      const updated = await stream.next()

      // Assert
      expect(initial.orders).toHaveLength(1)
      expect(updated).toStrictEqual({
        turn: 2,
        orders: expect.arrayContaining([...initial.orders, { ...order, cost: 7, playerId: player.account.id, id: expect.any(String) }]),
      })
      expect(updated.orders).toHaveLength(2)
    })

    it("should send the updated list to a connected subscriber when the player cancels an order", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })
      const gameId = await startGame(player)
      await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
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
      const view = await player.client.gameplay.getPlayerView.query({ gameId })
      const homeBuilding = view.buildings[0]
      Assert.isDefined(homeBuilding)
      await player.client.gameplay.submitOrder.mutate({
        gameId,
        turn: 1,
        type: OrderType.BUILD_STRUCTURE,
        planetId: homeBuilding.planetId,
        area: 3,
        buildingType: BuildingType.MINE,
      })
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
        ships: [expect.objectContaining({ type: ShipType.TRANSPORT, ownerPlayerId: player.account.id })],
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

    it("should keep one distinct transport at each player's home across turns and API sessions", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using firstServer = new ApiServer(await createApiStub({ db }))
      using secondServer = new ApiServer(await createApiStub({ db }))
      const alice = await firstServer.createClient({ authenticated: true })
      const bob = await secondServer.createClient({ authenticated: true })
      const gameId = await startGame(alice, bob)
      const initial = await alice.client.gameplay.getPlayerView.query({ gameId })
      const { turnProcessor } = await createTurnProcessorStub({ db })

      // Act
      await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      await turnProcessor.processNextDueTurn()
      const reopened = await bob.client.gameplay.getPlayerView.query({ gameId })

      // Assert
      const homes = initial.galaxy.systems
        .flatMap(({ planets }) => planets)
        .filter((planet) => planet.state !== ObservationState.UNKNOWN)
        .filter(({ ownerPlayerId }) => ownerPlayerId !== null)
      expect(homes).toHaveLength(2)
      expect(initial.ships).toHaveLength(2)
      expect(new Set(initial.ships.map(({ id }) => id)).size).toBe(2)
      for (const planet of homes) {
        expect(initial.ships).toContainEqual({
          id: expect.any(String),
          type: ShipType.TRANSPORT,
          x: planet.x,
          y: planet.y,
          ownerPlayerId: planet.ownerPlayerId,
          navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
        })
      }
      expect(reopened.turn).toBe(2)
      expect(reopened.ships).toStrictEqual(initial.ships)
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
      const homePlanets = view.galaxy.systems
        .flatMap(({ planets }) => planets)
        .filter((planet) => planet.state !== ObservationState.UNKNOWN)
        .filter(({ ownerPlayerId }) => ownerPlayerId !== null)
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

    it.each([
      {
        seed: 3,
        destination: { coordinates: "55:61:00", name: "star 697237", observedTurn: 7 },
        star: { coordinates: "65:20:00", state: ObservationState.VISIBLE, name: "star 258490", observedTurn: 4 },
        planet: { coordinates: "65:20:50", state: ObservationState.UNKNOWN },
      },
      {
        seed: 4,
        destination: { coordinates: "63:07:00", name: "star 609265", observedTurn: 5 },
        star: { coordinates: "53:99:00", state: ObservationState.UNKNOWN },
        planet: { coordinates: "53:99:25", state: ObservationState.VISIBLE, name: "planet 575267", observedTurn: 4 },
      },
    ])(
      "should observe $star.coordinates and $planet.coordinates independently on a trip to an unknown star",
      async ({ seed, destination, star, planet }) => {
        // Arrange
        await using db = await createIntegrationTestDb()
        using server = new ApiServer(await createApiStub({ db }))
        const player = await server.createClient({ authenticated: true })
        const { gameId, advanceToTurn } = await startGameWithTurnProcessor(db, seed, player)
        const api = player.client.gameplay
        const initial = await api.getPlayerView.query({ gameId })
        const [ship] = initial.ships
        Assert.isDefined(ship)
        const target = systemAt(initial, destination.coordinates).star
        const move = { gameId, turn: 1, type: OrderType.MOVE_SHIP, shipId: ship.id, destination: BodyRef.star({ starId: target.id }) }

        // Act & Assert
        expect(target).toStrictEqual({
          id: expect.any(String),
          coordinates: destination.coordinates,
          x: expect.any(Number),
          y: expect.any(Number),
          state: ObservationState.UNKNOWN,
        })
        await api.submitOrder.mutate(move)
        expect((await api.getPlayerView.query({ gameId })).galaxy).toStrictEqual(initial.galaxy)

        await advanceToTurn(4)
        const passing = await api.getPlayerView.query({ gameId })
        expect(systemAt(passing, destination.coordinates).star).toStrictEqual(target)
        const system = systemAt(passing, star.coordinates)
        expect(system.star).toMatchObject(star)
        expect(system.planets.find((body) => body.coordinates === planet.coordinates)).toMatchObject(planet)

        await advanceToTurn(destination.observedTurn)
        const approaching = await api.getPlayerView.query({ gameId })
        expect(systemAt(approaching, destination.coordinates).star).toMatchObject({
          ...destination,
          id: target.id,
          state: ObservationState.VISIBLE,
        })
      },
    )

    it("should hide a visible transport's orders and route from a player who sees both endpoints", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const bob = await server.createClient({ authenticated: true })
      const { gameId, advanceToTurn } = await startGameWithTurnProcessor(db, 1234, alice, bob)
      const owner = alice.client.gameplay
      const observer = bob.client.gameplay
      const initial = await owner.getPlayerView.query({ gameId })
      const home = homePlanet(initial)
      const transportIndex = initial.ships.findIndex((ship) => ship.ownerPlayerId === initial.player.id)
      const transport = initial.ships[transportIndex]
      Assert.isDefined(transport)
      const target = systemAt(initial, "55:71:00").star
      const origin = BodyRef.planet({ planetId: home.id })
      const destination = BodyRef.star({ starId: target.id })
      const order = { gameId, turn: 1, type: OrderType.MOVE_SHIP, shipId: transport.id, destination }
      const orientationDegrees = new Map([
        ["55:83:05", 292.201053],
        ["55:73:45", 267.017085],
      ]).get(home.coordinates)
      Assert.isDefined(orientationDegrees)

      // Act & Assert
      await owner.submitOrder.mutate(order)
      expect((await observer.getPlayerView.query({ gameId })).ships).toStrictEqual(initial.ships)
      expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
      expect((await readOrders(alice.client, gameId)).orders).toMatchObject([order])

      await advanceToTurn(2)
      const moving = await owner.getPlayerView.query({ gameId })
      const observed = await observer.getPlayerView.query({ gameId })
      expect(planetById(observed, home.id).state).toBe(ObservationState.VISIBLE)
      expect(systemAt(observed, target.coordinates).star.state).toBe(ObservationState.VISIBLE)
      const inTransit = moving.ships[transportIndex]
      Assert.isDefined(inTransit)
      const route = NavigationState.inTransit({ origin, destination, turnsTraveled: 1, turnsRequired: 2 })
      const privateTransport = { ...transport, x: inTransit.x, y: inTransit.y, navigation: route }
      expect(moving.ships).toStrictEqual(initial.ships.with(transportIndex, privateTransport))
      const publicTransport = {
        ...privateTransport,
        navigation: { type: NavigationStateType.IN_TRANSIT, orientationDegrees: expect.closeTo(orientationDegrees, 5) },
      }
      expect(observed.ships).toStrictEqual(initial.ships.with(transportIndex, publicTransport))

      await advanceToTurn(3)
      const arrived = { ...transport, x: target.x, y: target.y, navigation: NavigationState.stationed({ at: destination }) }
      const stationed = initial.ships.with(transportIndex, arrived)
      expect((await owner.getPlayerView.query({ gameId })).ships).toStrictEqual(stationed)
      expect((await observer.getPlayerView.query({ gameId })).ships).toStrictEqual(stationed)
    })

    it("should retain a surveyed planet's buildings until the next visit without retaining ships", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const bob = await server.createClient({ authenticated: true })
      const { gameId, advanceToTurn } = await startGameWithTurnProcessor(db, 4, alice, bob)
      const visitor = alice.client.gameplay
      const resident = bob.client.gameplay
      const initial = await visitor.getPlayerView.query({ gameId })
      const residentStart = await resident.getPlayerView.query({ gameId })
      const [transport] = initial.ships
      Assert.isDefined(transport)
      const home = homePlanet(initial)
      const target = homePlanet(residentStart)
      const visit = { gameId, type: OrderType.MOVE_SHIP, shipId: transport.id, destination: BodyRef.planet({ planetId: target.id }) }
      const visibleShips = [{ id: transport.id }, ...residentStart.ships].toSorted((a, b) => a.id.localeCompare(b.id))
      const knownBuildings = [...initial.buildings, ...residentStart.buildings].toSorted((a, b) => a.planetId.localeCompare(b.planetId))

      // Act & Assert
      await visitor.submitOrder.mutate({ ...visit, turn: 1 })
      const planned = await visitor.getPlayerView.query({ gameId })
      expect(planetById(planned, target.id)).toStrictEqual(planetById(initial, target.id))
      expect(planned).toMatchObject({ buildings: initial.buildings, ships: initial.ships })

      await advanceToTurn(2)
      const departing = await visitor.getPlayerView.query({ gameId })
      expect(departing.ships).toMatchObject([{ id: transport.id }])
      expect(planetById(departing, target.id)).toStrictEqual({
        id: target.id,
        coordinates: target.coordinates,
        x: target.x,
        y: target.y,
        starId: target.starId,
        size: target.size,
        areaMin: target.areaMin,
        areaMax: target.areaMax,
        state: ObservationState.UNKNOWN,
      })
      expect(departing.buildings).toStrictEqual(initial.buildings)

      await advanceToTurn(3)
      const visiting = await visitor.getPlayerView.query({ gameId })
      expect(planetById(visiting, target.id)).toStrictEqual({ ...target, observedTurn: 3 })
      expect(visiting.ships).toMatchObject(visibleShips)
      expect(visiting.buildings).toStrictEqual(knownBuildings)

      await visitor.submitOrder.mutate({ ...visit, turn: 3, destination: BodyRef.planet({ planetId: home.id }) })
      await advanceToTurn(4)
      const leaving = await visitor.getPlayerView.query({ gameId })
      const surveyed = { ...target, state: ObservationState.EXPLORED, observedTurn: 4 }
      expect(planetById(leaving, target.id)).toStrictEqual(surveyed)
      expect(leaving.ships).toMatchObject([{ id: transport.id }])
      expect(leaving.buildings).toStrictEqual(knownBuildings)

      await resident.submitOrder.mutate({
        gameId,
        turn: 4,
        type: OrderType.BUILD_STRUCTURE,
        buildingType: BuildingType.MINE,
        planetId: target.id,
        area: 3,
      })
      await advanceToTurn(5)
      const built = await resident.getPlayerView.query({ gameId })
      expect(built.buildings).toMatchObject([...residentStart.buildings, { planetId: target.id, type: BuildingType.MINE, area: 3 }])
      const away = await visitor.getPlayerView.query({ gameId })
      expect(planetById(away, target.id)).toStrictEqual(surveyed)
      expect(away.buildings).toStrictEqual(knownBuildings)
      expect(away.ships).toMatchObject([{ id: transport.id }])

      await visitor.submitOrder.mutate({ ...visit, turn: 5 })
      await advanceToTurn(7)
      const revisited = await visitor.getPlayerView.query({ gameId })
      expect(planetById(revisited, target.id)).toStrictEqual({ ...target, observedTurn: 7 })
      expect(revisited.buildings).toStrictEqual(
        [...initial.buildings, ...built.buildings].toSorted((a, b) => a.planetId.localeCompare(b.planetId)),
      )
      expect(revisited.ships).toMatchObject(visibleShips)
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
