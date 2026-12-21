import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import type { Planet, PlayerView } from "#api/types.ts"
import type { Database } from "#lib/db/createDb.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readOrders } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"

describe("Player View visibility", () => {
  it.each([
    {
      seed: 3,
      destinationCoordinates: "55:61:00",
      destinationName: "star 697237",
      firstSight: 7,
      star: "65:20:00",
      planet: "65:20:50",
      starFacts: { state: ObservationState.VISIBLE, name: "star 258490", observedTurn: 4 },
      planetFacts: { state: ObservationState.UNKNOWN },
    },
    {
      seed: 4,
      destinationCoordinates: "63:07:00",
      destinationName: "star 609265",
      firstSight: 5,
      star: "53:99:00",
      planet: "53:99:25",
      starFacts: { state: ObservationState.UNKNOWN },
      planetFacts: { state: ObservationState.VISIBLE, name: "planet 575267", observedTurn: 4 },
    },
  ])(
    "should observe $star and $planet independently on a trip to an unknown star",
    async ({ seed, destinationCoordinates, destinationName, firstSight, star, planet, starFacts, planetFacts }) => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const { client } = await server.createClient({ authenticated: true })
      const { createdGameId: gameId } = await client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: seed }),
      })
      await client.games.startGame.mutate({ gameId })
      const { turnProcessor } = await createTurnProcessorStub({ db })
      const api = client.gameplay
      const initial = await api.getPlayerView.query({ gameId })
      const [ship] = initial.ships
      const target = initial.galaxy.systems.find((system) => system.star.coordinates === destinationCoordinates)?.star
      Assert.isDefined(ship)
      Assert.isDefined(target)
      const destination = BodyRef.star({ starId: target.id })

      // Act & Assert
      await api.submitOrder.mutate({ gameId, turn: 1, type: OrderType.MOVE_SHIP, shipId: ship.id, destination })
      expect((await readOrders(client, gameId)).orders).toMatchObject([{ destination }])
      expect((await api.getPlayerView.query({ gameId })).galaxy).toStrictEqual(initial.galaxy)
      expect(target).toStrictEqual({
        id: target.id,
        coordinates: destinationCoordinates,
        x: target.x,
        y: target.y,
        state: ObservationState.UNKNOWN,
      })
      for (let turn = 1; turn <= 3; turn++) {
        await api.updateReadiness.mutate({ gameId, turn, isReady: true })
        expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      }

      const passing = await api.getPlayerView.query({ gameId })
      expect(passing.ships).toMatchObject([{ id: ship.id, navigation: { destination, turnsTraveled: 3 } }])
      expect(passing.galaxy.systems.find((system) => system.star.id === target.id)?.star).toStrictEqual(target)
      const system = passing.galaxy.systems.find((item) => item.star.coordinates === star)
      expect(system?.star).toMatchObject(starFacts)
      expect(system?.planets.find((body) => body.coordinates === planet)).toMatchObject(planetFacts)

      for (let turn = 4; turn < firstSight; turn++) {
        await api.updateReadiness.mutate({ gameId, turn, isReady: true })
        expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      }
      const approaching = await api.getPlayerView.query({ gameId })
      expect(approaching.galaxy.systems.find((item) => item.star.id === target.id)?.star).toMatchObject({
        id: target.id,
        state: ObservationState.VISIBLE,
        observedTurn: firstSight,
        name: destinationName,
      })
    },
  )

  it("should hide a visible transport's orders and route from a player who sees both endpoints", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const gameId = await startGame(alice, bob, 1234)
    const owner = alice.client.gameplay
    const observer = bob.client.gameplay
    const initial = await owner.getPlayerView.query({ gameId })
    const home = homePlanet(initial)
    const transport = initial.ships.find((ship) => ship.ownerPlayerId === initial.player.id)
    const target = initial.galaxy.systems.find(({ star }) => star.coordinates === "55:71:00")?.star
    Assert.isDefined(transport)
    Assert.isDefined(target)
    const origin = BodyRef.planet({ planetId: home.id })
    const destination = BodyRef.star({ starId: target.id })
    const order = { gameId, turn: 1, type: OrderType.MOVE_SHIP, shipId: transport.id, destination }

    // Act & Assert
    expect(transport.navigation).toStrictEqual(NavigationState.stationed({ at: origin }))
    await owner.submitOrder.mutate(order)
    const planned = await observer.getPlayerView.query({ gameId })
    expect(planned.ships).toStrictEqual(initial.ships)
    expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
    expect((await readOrders(alice.client, gameId)).orders).toMatchObject([order])

    await finishTurn(db, gameId, 1, [alice, bob])
    const inTransit = (await owner.getPlayerView.query({ gameId })).ships.find((ship) => ship.id === transport.id)
    Assert.isDefined(inTransit)
    expect(inTransit.navigation).toStrictEqual(NavigationState.inTransit({ origin, destination, turnsTraveled: 1, turnsRequired: 2 }))
    const observed = await observer.getPlayerView.query({ gameId })
    expect(planetById(observed, home.id).state).toBe(ObservationState.VISIBLE)
    expect(observed.galaxy.systems.find(({ star }) => star.id === target.id)?.star.state).toBe(ObservationState.VISIBLE)
    const orientationDegrees = new Map([
      ["55:83:05", 292.201053],
      ["55:73:45", 267.017085],
    ]).get(home.coordinates)
    Assert.isDefined(orientationDegrees)
    expect(observed.ships.find((ship) => ship.id === transport.id)).toStrictEqual({
      ...inTransit,
      navigation: { type: NavigationStateType.IN_TRANSIT, orientationDegrees: expect.closeTo(orientationDegrees, 5) },
    })

    await finishTurn(db, gameId, 2, [alice, bob])
    const arrived = (await owner.getPlayerView.query({ gameId })).ships.find((ship) => ship.id === transport.id)
    expect(arrived).toStrictEqual({ ...transport, x: target.x, y: target.y, navigation: NavigationState.stationed({ at: destination }) })
    expect((await observer.getPlayerView.query({ gameId })).ships).toContainEqual(arrived)
  })

  it("should retain a surveyed planet's buildings until the next visit without retaining ships", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const gameId = await startGame(alice, bob, 4)
    const visitor = alice.client.gameplay
    const resident = bob.client.gameplay
    const initial = await visitor.getPlayerView.query({ gameId })
    const other = await resident.getPlayerView.query({ gameId })
    const [transport] = initial.ships
    Assert.isDefined(transport)
    const home = homePlanet(initial)
    const target = homePlanet(other)
    const destination = BodyRef.planet({ planetId: target.id })
    const visit = { gameId, type: OrderType.MOVE_SHIP, shipId: transport.id, destination }

    // Act & Assert
    await visitor.submitOrder.mutate({ ...visit, turn: 1 })
    expect((await readOrders(alice.client, gameId)).orders).toMatchObject([{ destination }])
    expect(await visitor.getPlayerView.query({ gameId })).toStrictEqual(initial)
    await finishTurn(db, gameId, 1, [alice, bob])
    const departing = await visitor.getPlayerView.query({ gameId })
    expect(departing.ships).toMatchObject([{ id: transport.id, navigation: { destination, turnsTraveled: 1 } }])
    expect(planetById(departing, target.id)).toStrictEqual({
      id: target.id,
      coordinates: target.coordinates,
      x: target.x,
      y: target.y,
      starId: target.starId,
      size: target.size,
      areaMin: 7,
      areaMax: 12,
      state: ObservationState.UNKNOWN,
    })
    expect(departing.buildings).toStrictEqual(initial.buildings)

    await finishTurn(db, gameId, 2, [alice, bob])
    const visitView = await visitor.getPlayerView.query({ gameId })
    expect(planetById(visitView, target.id)).toStrictEqual({ ...target, observedTurn: 3 })
    expect(visitView.ships).toHaveLength(2)
    expect(visitView.buildings.filter((building) => building.planetId === target.id)).toStrictEqual(other.buildings)

    await visitor.submitOrder.mutate({ ...visit, turn: 3, destination: BodyRef.planet({ planetId: home.id }) })
    await finishTurn(db, gameId, 3, [alice, bob])
    const leaving = await visitor.getPlayerView.query({ gameId })
    const surveyed = { ...target, state: ObservationState.EXPLORED, observedTurn: 4 }
    expect(planetById(leaving, target.id)).toStrictEqual(surveyed)
    expect(leaving.ships).toMatchObject([{ id: transport.id }])
    expect(leaving.buildings).toStrictEqual(visitView.buildings)

    await resident.submitOrder.mutate({
      gameId,
      turn: 4,
      type: OrderType.BUILD_STRUCTURE,
      buildingType: BuildingType.MINE,
      planetId: target.id,
      area: 3,
    })
    await finishTurn(db, gameId, 4, [alice, bob])
    const built = await resident.getPlayerView.query({ gameId })
    expect(built.buildings).toContainEqual(expect.objectContaining({ type: BuildingType.MINE, area: 3 }))
    expect(built.ships).toStrictEqual(other.ships)
    const reloaded = await visitor.getPlayerView.query({ gameId })
    expect(planetById(reloaded, target.id)).toStrictEqual(surveyed)
    expect(reloaded.buildings).toStrictEqual(visitView.buildings)
    expect(reloaded.ships).toStrictEqual(initial.ships)

    await visitor.submitOrder.mutate({ ...visit, turn: 5 })
    await finishTurn(db, gameId, 5, [alice, bob])
    await finishTurn(db, gameId, 6, [alice, bob])
    const revisited = await visitor.getPlayerView.query({ gameId })
    expect(planetById(revisited, target.id)).toStrictEqual({ ...target, observedTurn: 7 })
    expect(revisited.buildings.filter((building) => building.planetId === target.id)).toStrictEqual(built.buildings)
    expect(revisited.ships).toHaveLength(2)
  })
})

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

async function startGame(alice: AuthenticatedApiClient, bob: AuthenticatedApiClient, mapGenerationSeed: number): Promise<GameId> {
  const { createdGameId: gameId } = await alice.client.games.create.mutate({
    configuration: createGameConfigurationStub({ mapGenerationSeed }),
  })
  await bob.client.games.join.mutate({ gameId })
  await alice.client.games.startGame.mutate({ gameId })
  return gameId
}

async function finishTurn(
  db: Database,
  gameId: GameId,
  turn: number,
  [alice, bob]: readonly [AuthenticatedApiClient, AuthenticatedApiClient],
): Promise<void> {
  await alice.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
  await bob.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
  const { turnProcessor } = await createTurnProcessorStub({ db })
  expect(await turnProcessor.processNextDueTurn()).toBe("processed")
}
