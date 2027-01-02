import { Assert, branded } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import type { PlanetView, ShipView, WorldView, StarSystemView } from "#api/types.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readOrders } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { GetWorldViewError, GetWorldViewErrorResponses } from "./getWorldView/getWorldView.error.ts"
import { createGameWithNonPlayer } from "./testing/createGameWithNonPlayer.ts"
import { homePlanet } from "./testing/homePlanet.ts"
import { startCargoGame } from "./testing/startCargoGame.ts"
import { startGame, startGameWithTurnProcessor } from "./testing/startGame.ts"

function systemAt(view: WorldView, coordinates: string): StarSystemView {
  const system = view.galaxy.systems.find(({ star }) => star.coordinates === coordinates)
  Assert.isDefined(system)
  return system
}

function planetById(view: WorldView, id: PlanetView["id"]): PlanetView {
  const planet = view.galaxy.systems.flatMap(({ planets }) => planets).find((body) => body.id === id)
  Assert.isDefined(planet)
  return planet
}

describe("gameplay.router.getWorldView", () => {
  it("should reject an authenticated player who has not joined the unstarted game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { gameId, nonPlayer } = await createGameWithNonPlayer(server)

    // Act
    const result = nonPlayer.client.gameplay.getWorldView.query({ gameId })

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
  })

  it("should report a missing Turn for a member of an unstarted game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const { createdGameId } = await player.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })

    // Act
    const worldView = player.client.gameplay.getWorldView.query({ gameId: createdGameId })

    // Assert
    await expect(worldView).rejects.toMatchErrorResponse(GetWorldViewErrorResponses[GetWorldViewError.TURN_NOT_FOUND])
  })

  it("should get the authenticated player's world view for a started game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const createdGameId = await startGame(player)

    // Act
    const getWorldViewResult = await player.client.gameplay.getWorldView.query({ gameId: createdGameId })

    // Assert
    expect(getWorldViewResult).toStrictEqual<typeof getWorldViewResult>({
      gameId: createdGameId,
      player: { id: branded(player.account.id), color: PlayerColor.TURQUOISE, credits: branded(100) },
      opponents: {},
      inventory: [],
      ships: [expect.objectContaining({ type: ShipType.TRANSPORT, ownerPlayerId: player.account.id })],
      buildings: [
        expect.objectContaining({ type: BuildingType.COMMAND_CENTER, area: 1 }),
        expect.objectContaining({ type: BuildingType.TRADE_CENTER, area: 2 }),
      ],
      galaxy: expect.any(Object), // INTENT: Verified by the snapshot test
      turn: TurnNumber.create(1),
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
    const creatorWorldView = await creator.client.gameplay.getWorldView.query({ gameId: createdGameId })
    const opponentWorldView = await firstOpponent.client.gameplay.getWorldView.query({ gameId: createdGameId })

    // Assert
    expect(creatorWorldView.player).toStrictEqual({ id: creator.account.id, color: PlayerColor.TURQUOISE, credits: 100 })
    expect(opponentWorldView.player.credits).toBe(100)
    expect(opponentWorldView.opponents[creatorWorldView.player.id]).toStrictEqual({ id: creator.account.id, color: PlayerColor.TURQUOISE })
    expect(creatorWorldView.opponents).toStrictEqual({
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
    const initial = await alice.client.gameplay.getWorldView.query({ gameId })
    const { turnProcessor } = await createTurnProcessorStub({ db })

    // Act
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await turnProcessor.processNextDueTurn()
    const reopened = await bob.client.gameplay.getWorldView.query({ gameId })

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
    const view = await creator.client.gameplay.getWorldView.query(game)
    const reopened = await opponent.client.gameplay.getWorldView.query(game)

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
      const initial = await api.getWorldView.query({ gameId })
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
      expect((await api.getWorldView.query({ gameId })).galaxy).toStrictEqual(initial.galaxy)

      await advanceToTurn(4)
      const passing = await api.getWorldView.query({ gameId })
      expect(systemAt(passing, destination.coordinates).star).toStrictEqual(target)
      const system = systemAt(passing, star.coordinates)
      expect(system.star).toMatchObject(star)
      expect(system.planets.find((body) => body.coordinates === planet.coordinates)).toMatchObject(planet)

      await advanceToTurn(destination.observedTurn)
      const approaching = await api.getWorldView.query({ gameId })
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
    const initial = await owner.getWorldView.query({ gameId })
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
    expect((await observer.getWorldView.query({ gameId })).ships).toStrictEqual(initial.ships)
    expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
    expect((await readOrders(alice.client, gameId)).orders).toMatchObject([order])

    await advanceToTurn(2)
    const moving = await owner.getWorldView.query({ gameId })
    const observed = await observer.getWorldView.query({ gameId })
    expect(planetById(observed, home.id).state).toBe(ObservationState.VISIBLE)
    expect(systemAt(observed, target.coordinates).star.state).toBe(ObservationState.VISIBLE)
    const inTransit = moving.ships[transportIndex]
    Assert.isDefined(inTransit)
    const route = NavigationState.inTransit({ origin, destination, turnsTraveled: 1, turnsRequired: 2 })
    const privateTransport: ShipView = { ...transport, x: inTransit.x, y: inTransit.y, navigation: { ...route, visibility: "full" } }
    expect(moving.ships).toStrictEqual(initial.ships.with(transportIndex, privateTransport))
    const publicTransport: ShipView = {
      ...privateTransport,
      navigation: {
        type: NavigationStateType.IN_TRANSIT,
        visibility: "limited",
        orientationDegrees: expect.closeTo(orientationDegrees, 5),
      },
    }
    expect(observed.ships).toStrictEqual(initial.ships.with(transportIndex, publicTransport))

    await advanceToTurn(3)
    const arrived = { ...transport, x: target.x, y: target.y, navigation: NavigationState.stationed({ at: destination }) }
    const stationed = initial.ships.with(transportIndex, arrived)
    expect((await owner.getWorldView.query({ gameId })).ships).toStrictEqual(stationed)
    expect((await observer.getWorldView.query({ gameId })).ships).toStrictEqual(stationed)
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
    const initial = await visitor.getWorldView.query({ gameId })
    const residentStart = await resident.getWorldView.query({ gameId })
    const [transport] = initial.ships
    Assert.isDefined(transport)
    const home = homePlanet(initial)
    const target = homePlanet(residentStart)
    const visit = { gameId, type: OrderType.MOVE_SHIP, shipId: transport.id, destination: BodyRef.planet({ planetId: target.id }) }
    const visibleShips = [{ id: transport.id }, ...residentStart.ships].toSorted((a, b) => a.id.localeCompare(b.id))
    const knownBuildings = [...initial.buildings, ...residentStart.buildings].toSorted((a, b) => a.planetId.localeCompare(b.planetId))

    // Act & Assert
    await visitor.submitOrder.mutate({ ...visit, turn: 1 })
    const planned = await visitor.getWorldView.query({ gameId })
    expect(planetById(planned, target.id)).toStrictEqual(planetById(initial, target.id))
    expect(planned).toMatchObject({ buildings: initial.buildings, ships: initial.ships })

    await advanceToTurn(2)
    const departing = await visitor.getWorldView.query({ gameId })
    expect(departing.ships).toMatchObject([{ id: transport.id }])
    expect(planetById(departing, target.id)).toStrictEqual({
      id: target.id,
      coordinates: target.coordinates,
      x: target.x,
      y: target.y,
      size: target.size,
      areaMin: target.areaMin,
      areaMax: target.areaMax,
      state: ObservationState.UNKNOWN,
    })
    expect(departing.buildings).toStrictEqual(initial.buildings)

    await advanceToTurn(3)
    const visiting = await visitor.getWorldView.query({ gameId })
    expect(planetById(visiting, target.id)).toStrictEqual({ ...target, observedTurn: 3 })
    expect(visiting.ships).toMatchObject(visibleShips)
    expect(visiting.buildings).toStrictEqual(knownBuildings)

    await visitor.submitOrder.mutate({ ...visit, turn: 3, destination: BodyRef.planet({ planetId: home.id }) })
    await advanceToTurn(4)
    const leaving = await visitor.getWorldView.query({ gameId })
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
    const built = await resident.getWorldView.query({ gameId })
    expect(built.buildings).toMatchObject([...residentStart.buildings, { planetId: target.id, type: BuildingType.MINE, area: 3 }])
    const away = await visitor.getWorldView.query({ gameId })
    expect(planetById(away, target.id)).toStrictEqual(surveyed)
    expect(away.buildings).toStrictEqual(knownBuildings)
    expect(away.ships).toMatchObject([{ id: transport.id }])

    await visitor.submitOrder.mutate({ ...visit, turn: 5 })
    await advanceToTurn(7)
    const revisited = await visitor.getWorldView.query({ gameId })
    expect(planetById(revisited, target.id)).toStrictEqual({ ...target, observedTurn: 7 })
    expect(revisited.buildings).toStrictEqual(
      [...initial.buildings, ...built.buildings].toSorted((a, b) => a.planetId.localeCompare(b.planetId)),
    )
    expect(revisited.ships).toMatchObject(visibleShips)
  })

  it("should update cargo locations for the owner and a visitor when the transfer resolves", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { owner, visitor, gameId, loadScout, inventory, first, advanceToTurn } = await startCargoGame(server, db)
    await owner.client.gameplay.submitOrder.mutate(loadScout)

    // Act
    const pending = await visitor.client.gameplay.getWorldView.query({ gameId })
    await advanceToTurn(8)
    const loaded = await owner.client.gameplay.getWorldView.query({ gameId })
    const observed = await visitor.client.gameplay.getWorldView.query({ gameId })

    // Assert
    expect(pending.inventory).toStrictEqual(inventory)
    expect(loaded.inventory.filter((item) => item.id === first.id)).toStrictEqual([{ ...first, location: loadScout.to }])
    expect(observed.inventory).toStrictEqual(loaded.inventory)
  })

  it("should reject invalid game ids", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })

    // Act
    // @ts-expect-error Testing runtime input parsing with an invalid game id
    const getWorldView = player.client.gameplay.getWorldView.query({ gameId: "not-a-game-id" })

    // Assert
    await expect(getWorldView).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
  })

  it("should reject anonymous world view reads", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const anonymous = await apiServer.createClient({ authenticated: false })

    // Act
    const getWorldView = anonymous.client.gameplay.getWorldView.query({ gameId: 1 })

    // Assert
    await expect(getWorldView).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
  })
})
