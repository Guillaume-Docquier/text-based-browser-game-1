import { Assert, Datetime, Result, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Credits } from "shared/domain/players/Credits.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { ResourceType } from "shared/domain/world/resources/ResourceType.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { afterEach, describe, expect, vi, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import type { PlanetView, WorldView } from "#api/types.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readTurnState } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { type ProcessedTurnModel, TurnsRepository } from "#turn-processing/turns.repository.ts"

type GameplayClient = AuthenticatedApiClient["client"]["gameplay"]

function miningPlayers(target: PlanetView, alice: AuthenticatedApiClient, bob: AuthenticatedApiClient): [GameplayClient, GameplayClient] {
  return target.state === ObservationState.VISIBLE
    ? [alice.client.gameplay, bob.client.gameplay]
    : [bob.client.gameplay, alice.client.gameplay]
}

describe("TurnProcessor", () => {
  describe("processTurnsForever", () => {
    afterEach(() => {
      vi.clearAllTimers()
      vi.useRealTimers()
    })

    it("should process all currently due turns before waiting", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const player = await apiServer.createClient({ authenticated: true })

      const turnInterval = Time.create(100, UnitOfTime.SECONDS)
      const { createdGameId: firstGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(turnInterval, UnitOfTime.SECONDS) / 2 }),
      })
      await player.client.games.startGame.mutate({ gameId: firstGameId })

      const { createdGameId: secondGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(turnInterval, UnitOfTime.SECONDS) }),
      })
      await player.client.games.startGame.mutate({ gameId: secondGameId })

      const { turnProcessor } = await createTurnProcessorStub({ db, clock })

      // Act
      vi.useFakeTimers()
      clock.increment({ time: turnInterval })
      await turnProcessor.processTurnsForever({ interval: Time.create(1, UnitOfTime.SECONDS) })

      // Assert
      expect(vi.getTimerCount()).toBe(1)
      vi.clearAllTimers()
      vi.useRealTimers()

      expect(await player.client.gameplay.getWorldView.query({ gameId: firstGameId })).toMatchObject({
        turn: 2,
      })

      expect(await player.client.gameplay.getWorldView.query({ gameId: secondGameId })).toMatchObject({
        turn: 2,
      })
    })

    it("should wait before retrying when the selected turn processing fails", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      const { api, accountsRepository, logger } = await createApiStub({ db, clock })
      using apiServer = new ApiServer({ api, accountsRepository })
      const player = await apiServer.createClient({ authenticated: true })

      const turnInterval = Time.create(100, UnitOfTime.SECONDS)
      const { createdGameId: failingGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(turnInterval, UnitOfTime.SECONDS) }),
      })
      await player.client.games.startGame.mutate({ gameId: failingGameId })

      const { createdGameId: successfulGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(turnInterval, UnitOfTime.SECONDS) }),
      })
      await player.client.games.startGame.mutate({ gameId: successfulGameId })

      const turnsRepository = new FailingTurnsRepository({ db, logger, failingGameId })
      const { turnProcessor } = await createTurnProcessorStub({ db, clock, turnsRepository })

      // Act
      vi.useFakeTimers()
      clock.increment({ time: turnInterval })
      await turnProcessor.processTurnsForever({ interval: Time.create(1, UnitOfTime.SECONDS) })

      // Assert
      expect(vi.getTimerCount()).toBe(1)
      vi.clearAllTimers()
      vi.useRealTimers()

      expect(await player.client.gameplay.getWorldView.query({ gameId: failingGameId })).toMatchObject({
        turn: 1,
      })

      expect(await player.client.gameplay.getWorldView.query({ gameId: successfulGameId })).toMatchObject({
        turn: 1,
      })
    })
  })

  describe("processNextDueTurn", () => {
    it("should keep extracted metal across turns and hide it when a visiting ship leaves vision", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const alice = await apiServer.createClient({ authenticated: true })
      const bob = await apiServer.createClient({ authenticated: true })
      const { createdGameId: gameId } = await alice.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: 2, mapGenerationSeed: 4 }),
      })
      await bob.client.games.join.mutate({ gameId })
      await alice.client.games.startGame.mutate({ gameId })
      const initial = await alice.client.gameplay.getWorldView.query({ gameId })
      const planets = initial.galaxy.systems.flatMap(({ planets }) => planets)
      const target = planets.find((planet) => planet.coordinates === "53:29:25")
      Assert.isDefined(target)
      const [miner, visitor] = miningPlayers(target, alice, bob)
      const home = (await miner.getWorldView.query({ gameId })).buildings[0]
      const visitorView = await visitor.getWorldView.query({ gameId })
      const transport = visitorView.ships.find((ship) => ship.ownerPlayerId === visitorView.player.id)
      Assert.isDefined(home)
      Assert.isDefined(transport)
      const { turnProcessor } = await createTurnProcessorStub({ db })
      async function finishTurn(turn: number): Promise<void> {
        await miner.updateReadiness.mutate({ gameId, turn, isReady: true })
        await visitor.updateReadiness.mutate({ gameId, turn, isReady: true })
        expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      }
      const destination = BodyRef.planet({ planetId: target.id })
      await miner.submitOrder.mutate({
        gameId,
        turn: 1,
        type: OrderType.BUILD_STRUCTURE,
        planetId: home.planetId,
        buildingType: BuildingType.SHIPYARD,
        area: 3,
      })
      await finishTurn(1)
      const yard = (await miner.getWorldView.query({ gameId })).buildings.find((building) => building.type === BuildingType.SHIPYARD)
      Assert.isDefined(yard)
      await miner.submitOrder.mutate({ gameId, turn: 2, type: OrderType.BUILD_SHIP, shipyardId: yard.id, shipType: ShipType.COLONY })
      await finishTurn(2)
      const colony = (await miner.getWorldView.query({ gameId })).ships.find((ship) => ship.type === ShipType.COLONY)
      Assert.isDefined(colony)
      await miner.submitOrder.mutate({ gameId, turn: 3, type: OrderType.MOVE_SHIP, shipId: colony.id, destination })
      await finishTurn(3)
      await miner.submitOrder.mutate({ gameId, turn: 4, type: OrderType.CLAIM_PLANET, shipId: colony.id })
      await finishTurn(4)

      // Act
      await miner.submitOrder.mutate({
        gameId,
        turn: 5,
        type: OrderType.BUILD_STRUCTURE,
        planetId: target.id,
        buildingType: BuildingType.MINE,
        area: 2,
      })
      await visitor.submitOrder.mutate({ gameId, turn: 5, type: OrderType.MOVE_SHIP, shipId: transport.id, destination })
      await finishTurn(5)
      const built = await miner.getWorldView.query({ gameId })
      await finishTurn(6)
      const mined = await miner.getWorldView.query({ gameId })
      const visiting = await visitor.getWorldView.query({ gameId })
      const visitorHome = visitorView.buildings[0]
      Assert.isDefined(visitorHome)
      await visitor.submitOrder.mutate({
        gameId,
        turn: 7,
        type: OrderType.MOVE_SHIP,
        shipId: transport.id,
        destination: BodyRef.planet({ planetId: visitorHome.planetId }),
      })
      await finishTurn(7)
      const accumulated = await miner.getWorldView.query({ gameId })
      const surveyed = await visitor.getWorldView.query({ gameId })
      await finishTurn(8)
      const remembered = await visitor.getWorldView.query({ gameId })

      // Assert
      expect(built.inventory).toStrictEqual([])
      const metal = { id: expect.any(String), type: ResourceType.METAL, location: InventoryRef.planet({ planetId: target.id }) }
      expect(mined.inventory).toStrictEqual([metal, metal])
      expect(visiting.inventory).toStrictEqual(mined.inventory)
      expect(accumulated.inventory).toStrictEqual([metal, metal, metal, metal])
      expect(accumulated.inventory).toStrictEqual(expect.arrayContaining(mined.inventory))
      for (const view of [surveyed, remembered]) {
        expect(view.inventory).toStrictEqual([])
        expect(view.galaxy.systems.flatMap((system) => system.planets).find((planet) => planet.id === target.id)).toMatchObject({
          state: ObservationState.EXPLORED,
          observedTurn: 8,
          metalDensity: 2,
          metalDeposit: 11,
        })
        expect(view.buildings).toContainEqual(expect.objectContaining({ planetId: target.id, type: BuildingType.MINE }))
      }
    })

    it("should build once and start collecting income from the new trade center on the next turn", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const { client } = await apiServer.createClient({ authenticated: true })
      const { createdGameId: gameId } = await client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })
      await client.games.startGame.mutate({ gameId })
      const initial = await client.gameplay.getWorldView.query({ gameId })
      const homeBuilding = initial.buildings[0]
      Assert.isDefined(homeBuilding)
      const { planetId } = homeBuilding
      await client.gameplay.submitOrder.mutate({
        gameId,
        turn: 1,
        type: OrderType.BUILD_STRUCTURE,
        planetId,
        area: 3,
        buildingType: BuildingType.TRADE_CENTER,
      })
      const { turnProcessor } = await createTurnProcessorStub({ db })

      // Act
      await client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
      await turnProcessor.processNextDueTurn()
      const afterBuild = await client.gameplay.getWorldView.query({ gameId })
      await client.gameplay.updateReadiness.mutate({ gameId, turn: 2, isReady: true })
      await turnProcessor.processNextDueTurn()
      const next = await client.gameplay.getWorldView.query({ gameId })

      // Assert
      expect(afterBuild.buildings).toStrictEqual([
        ...initial.buildings,
        { id: expect.any(String), planetId, area: 3, type: BuildingType.TRADE_CENTER },
      ])
      expect(afterBuild.player.credits).toBe(100)
      expect(next.turn).toBe(3)
      expect(next.buildings).toStrictEqual(afterBuild.buildings)
      expect(next.player.credits).toBe(110)
    })

    it.each([
      { scenario: "one contested planet", secondTargetIndex: 0, remainingShips: 1 },
      { scenario: "two different planets", secondTargetIndex: 1, remainingShips: 0 },
    ])(
      "should persist each claim, consume only winners and allow construction next turn [$scenario]",
      async ({ secondTargetIndex, remainingShips }) => {
        // Arrange
        await using db = await createIntegrationTestDb()
        using apiServer = new ApiServer(await createApiStub({ db }))
        const { client } = await apiServer.createClient({ authenticated: true })
        const { createdGameId: gameId } = await client.games.create.mutate({
          configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
        })
        await client.games.startGame.mutate({ gameId })
        const { turnProcessor } = await createTurnProcessorStub({ db })
        const api = client.gameplay
        async function finishTurn(turn: number): Promise<void> {
          await api.updateReadiness.mutate({ gameId, turn, isReady: true })
          expect(await turnProcessor.processNextDueTurn()).toBe("processed")
        }

        const initial = await api.getWorldView.query({ gameId })
        const { home, target, secondTarget } = selectClaimTargets(initial, secondTargetIndex)
        await api.submitOrder.mutate({
          gameId,
          turn: 1,
          type: OrderType.BUILD_STRUCTURE,
          buildingType: BuildingType.SHIPYARD,
          planetId: home.id,
          area: 3,
        })
        await finishTurn(1)
        const yard = (await api.getWorldView.query({ gameId })).buildings.find((building) => building.type === BuildingType.SHIPYARD)
        Assert.isDefined(yard)
        for (const turn of [2, 3]) {
          await api.submitOrder.mutate({ gameId, turn, type: OrderType.BUILD_SHIP, shipType: ShipType.COLONY, shipyardId: yard.id })
          await finishTurn(turn)
        }
        const ships = (await api.getWorldView.query({ gameId })).ships.filter((ship) => ship.type === ShipType.COLONY)
        expect(ships).toHaveLength(2)
        const destination = BodyRef.planet({ planetId: target.id })
        const destinations = [destination, BodyRef.planet({ planetId: secondTarget.id })]
        for (const [index, ship] of ships.entries()) {
          const shipDestination = destinations[index]
          Assert.isDefined(shipDestination)
          await api.submitOrder.mutate({
            gameId,
            turn: 4,
            type: OrderType.MOVE_SHIP,
            shipId: ship.id,
            destination: shipDestination,
          })
        }
        await finishTurn(4)
        const arrived = await api.getWorldView.query({ gameId })
        for (const ship of ships) {
          await api.submitOrder.mutate({ gameId, turn: 5, type: OrderType.CLAIM_PLANET, shipId: ship.id })
        }

        // Act
        await finishTurn(5)
        const claimed = await api.getWorldView.query({ gameId })
        await api.submitOrder.mutate({
          gameId,
          turn: 6,
          type: OrderType.BUILD_STRUCTURE,
          buildingType: BuildingType.MINE,
          planetId: target.id,
          area: 2,
        })
        await finishTurn(6)
        const built = await api.getWorldView.query({ gameId })

        // Assert
        const claimedPlanets = claimed.galaxy.systems.flatMap(({ planets }) => planets)
        for (const planet of [target, secondTarget]) {
          expect(claimedPlanets.find(({ id }) => id === planet.id)).toStrictEqual({
            ...planet,
            ownerPlayerId: initial.player.id,
            observedTurn: TurnNumber.create(6),
          })
        }
        expect(claimed.player.credits).toBe(arrived.player.credits + 5)
        expect(claimed.ships.filter((ship) => ship.type !== ShipType.COLONY)).toStrictEqual(initial.ships)
        const remaining = claimed.ships.filter((ship) => ship.type === ShipType.COLONY)
        expect(remaining).toHaveLength(remainingShips)
        for (const ship of remaining) {
          expect(arrived.ships).toContainEqual(ship)
          expect(ship.navigation).toStrictEqual(NavigationState.stationed({ at: destination }))
        }
        const center = { id: expect.any(String), planetId: target.id, area: 1, type: BuildingType.COMMAND_CENTER }
        expect(claimed.buildings.filter(({ planetId }) => planetId === target.id)).toStrictEqual([center])
        expect(built.buildings.filter(({ planetId }) => planetId === target.id)).toStrictEqual([
          center,
          { id: expect.any(String), planetId: target.id, area: 2, type: BuildingType.MINE },
        ])
      },
    )

    it("should process the current turn and queue the next one", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      const { api, accountsRepository } = await createApiStub({ db, clock })
      using apiServer = new ApiServer({ api, accountsRepository })
      const player = await apiServer.createClient({ authenticated: true })

      const turnInterval = Time.create(1000, UnitOfTime.SECONDS)
      const { createdGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(turnInterval, UnitOfTime.SECONDS) }),
      })

      await player.client.games.startGame.mutate({ gameId: createdGameId })
      const initialWorldView = await player.client.gameplay.getWorldView.query({ gameId: createdGameId })
      const expectedGalaxy = structuredClone(initialWorldView.galaxy)
      const bodies = expectedGalaxy.systems.flatMap(({ star, planets }) => [star, ...planets])
      const knownBodies = bodies.filter((body) => body.state !== ObservationState.UNKNOWN)
      for (const body of knownBodies.filter((body) => body.state === ObservationState.VISIBLE)) {
        body.observedTurn = TurnNumber.create(2)
      }

      const { turnProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })

      // Act
      clock.increment({ time: turnInterval })
      await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
      await turnProcessor.processNextDueTurn()

      // Assert
      const worldView = await player.client.gameplay.getWorldView.query({ gameId: createdGameId })
      expect(worldView).toStrictEqual<typeof worldView>({
        ...initialWorldView,
        galaxy: expectedGalaxy,
        player: { ...initialWorldView.player, credits: Credits.create(105) },
        turn: TurnNumber.create(2),
      })
      expect(await readTurnState(player.client, createdGameId)).toMatchObject({
        turn: 2,
        turnEndsAt: Datetime.increment({ date: clock.now(), time: turnInterval }).toISOString(),
      })
    })

    it.each([
      {
        schedule: "from closure time when the delay is below the threshold",
        turnIntervalSeconds: 100,
        elapsedSeconds: 110,
        expectedDeadline: "2026-01-01T00:03:20.000Z",
      },
      {
        schedule: "from closure time when the delay equals the threshold",
        turnIntervalSeconds: 100,
        elapsedSeconds: 115,
        expectedDeadline: "2026-01-01T00:03:20.000Z",
      },
      {
        schedule: "from processing time when the delay exceeds 15 percent of the interval",
        turnIntervalSeconds: 100,
        elapsedSeconds: 116,
        expectedDeadline: "2026-01-01T00:03:36.000Z",
      },
      {
        schedule: "from processing time when the delay exceeds the two-minute cap",
        turnIntervalSeconds: 6000,
        elapsedSeconds: 6180,
        expectedDeadline: "2026-01-01T03:23:00.000Z",
      },
    ])("should schedule the next turn $schedule", async ({ turnIntervalSeconds, elapsedSeconds, expectedDeadline }) => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock({ startDate: new Date("2026-01-01T00:00:00.000Z") })
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const player = await apiServer.createClient({ authenticated: true })
      const { createdGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds, mapGenerationSeed: 123 }),
      })
      await player.client.games.startGame.mutate({ gameId: createdGameId })
      const { turnProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })

      // Act
      clock.increment({ time: Time.create(elapsedSeconds, UnitOfTime.SECONDS) })
      await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
      await turnProcessor.processNextDueTurn()

      // Assert
      expect(await readTurnState(player.client, createdGameId)).toMatchObject({
        turn: 2,
        turnEndsAt: expectedDeadline,
      })
    })

    it("should process only the earliest scheduled turn in one invocation", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const player = await apiServer.createClient({ authenticated: true })

      const laterTurnInterval = Time.create(100, UnitOfTime.SECONDS)
      const { createdGameId: laterGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(laterTurnInterval, UnitOfTime.SECONDS) }),
      })
      await player.client.games.startGame.mutate({ gameId: laterGameId })

      const earlierTurnInterval = Time.create(50, UnitOfTime.SECONDS)
      const { createdGameId: earlierGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(earlierTurnInterval, UnitOfTime.SECONDS) }),
      })
      await player.client.games.startGame.mutate({ gameId: earlierGameId })

      const { turnProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })

      // Act
      clock.increment({ time: Time.create(200, UnitOfTime.SECONDS) })
      await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
      await turnProcessor.processNextDueTurn()

      // Assert
      expect(await player.client.gameplay.getWorldView.query({ gameId: laterGameId })).toMatchObject({
        turn: 1,
      })

      expect(await player.client.gameplay.getWorldView.query({ gameId: earlierGameId })).toMatchObject({
        turn: 2,
      })
    })

    it("should be able to process the same turn over time", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const player = await apiServer.createClient({ authenticated: true })

      const turnInterval = Time.create(50, UnitOfTime.SECONDS)
      const { createdGameId: gameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(turnInterval, UnitOfTime.SECONDS) }),
      })
      await player.client.games.startGame.mutate({ gameId })

      const { turnProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })

      // Act
      clock.increment({ time: turnInterval })
      await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
      await turnProcessor.processNextDueTurn()

      clock.increment({ time: turnInterval })
      await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
      await turnProcessor.processNextDueTurn()

      // Assert
      expect(await player.client.gameplay.getWorldView.query({ gameId })).toMatchObject({
        turn: 3,
      })
    })

    it("should not process another turn when the selected turn processing fails", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      const { api, accountsRepository, logger } = await createApiStub({ db, clock })
      using apiServer = new ApiServer({ api, accountsRepository })
      const player = await apiServer.createClient({ authenticated: true })

      const failingTurnInterval = Time.create(50, UnitOfTime.SECONDS)
      const { createdGameId: failingGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(failingTurnInterval, UnitOfTime.SECONDS) }),
      })
      await player.client.games.startGame.mutate({ gameId: failingGameId })

      const successfulTurnInterval = Time.create(100, UnitOfTime.SECONDS)
      const { createdGameId: successfulGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: Time.in(successfulTurnInterval, UnitOfTime.SECONDS) }),
      })
      await player.client.games.startGame.mutate({ gameId: successfulGameId })

      const turnsRepository = new FailingTurnsRepository({ db, logger, failingGameId })
      const { turnProcessor } = await createTurnProcessorStub({ db, clock, turnsRepository })

      // Act
      clock.increment({ time: successfulTurnInterval })
      await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
      await turnProcessor.processNextDueTurn()

      // Assert
      expect(await player.client.gameplay.getWorldView.query({ gameId: failingGameId })).toMatchObject({
        turn: 1,
      })

      expect(await player.client.gameplay.getWorldView.query({ gameId: successfulGameId })).toMatchObject({
        turn: 1,
      })
    })

    it("should not do anything in case of failure", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      const { api, accountsRepository, logger } = await createApiStub({ db, clock })
      using apiServer = new ApiServer({ api, accountsRepository })
      const player = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ turnIntervalSeconds: 10 }),
      })
      await player.client.games.startGame.mutate({ gameId: createdGameId })

      const turnsRepository = new FailingTurnsRepository({ db, logger, failingGameId: createdGameId })
      const { turnProcessor } = await createTurnProcessorStub({ db, clock, turnsRepository })
      const turnToProcess = { gameId: createdGameId, turn: TurnNumber.create(1) }

      // Act
      clock.increment({ time: Time.create(10, UnitOfTime.SECONDS) })
      await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
      const failedProcessingResult = await turnProcessor.processNextDueTurn()
      const worldViewAfterFailedSave = await player.client.gameplay.getWorldView.query({ gameId: createdGameId })

      turnsRepository.shouldFail = false
      await turnsRepository.resetProcessingAttempt(turnToProcess)
      const retriedProcessingResult = await turnProcessor.processNextDueTurn()
      const worldViewAfterRetry = await player.client.gameplay.getWorldView.query({ gameId: createdGameId })

      // Assert
      expect(failedProcessingResult).toBe("failed")
      expect(worldViewAfterFailedSave).toMatchObject({
        turn: 1,
      })
      expect(retriedProcessingResult).toBe("processed")
      expect(worldViewAfterRetry).toMatchObject({
        turn: 2,
      })
    })
  })
})

function selectClaimTargets(
  view: WorldView,
  secondTargetIndex: number,
): { home: PlanetView; target: PlanetView; secondTarget: PlanetView } {
  const home = view.galaxy.systems
    .flatMap(({ planets }) => planets)
    .find((planet) => planet.state !== ObservationState.UNKNOWN && planet.ownerPlayerId === view.player.id)
  Assert.isDefined(home)
  const system = view.galaxy.systems.find(({ planets }) => planets.includes(home))
  Assert.isDefined(system)

  const targets = system.planets.filter((planet) => planet.id !== home.id)
  const target = targets[0]
  const secondTarget = targets[secondTargetIndex]
  Assert.isDefined(target)
  Assert.isDefined(secondTarget)
  return { home, target, secondTarget }
}

class FailingTurnsRepository extends TurnsRepository {
  private readonly failingGameId: number

  public shouldFail = true

  public constructor({
    db,
    logger,
    failingGameId,
  }: ConstructorParameters<typeof TurnsRepository>[0] & {
    failingGameId: number
  }) {
    super({ db, logger })
    this.failingGameId = failingGameId
  }

  public override async saveProcessedTurn(processedTurn: ProcessedTurnModel): Promise<Result<{ saved: true }, string>> {
    if (processedTurn.gameStateDelta.gameId === this.failingGameId && this.shouldFail) {
      return Result.Failure("Expected turn save failure")
    }

    return await super.saveProcessedTurn(processedTurn)
  }
}
