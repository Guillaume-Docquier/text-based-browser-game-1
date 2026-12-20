import { Assert, Datetime, Result, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Credits } from "shared/domain/players/Credits.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"
import { afterEach, describe, expect, vi, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import type { KnownPlanet, Planet, PlayerView } from "#api/types.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readTurnState } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { type ProcessedTurnModel, TurnsRepository } from "#turn-processing/turns.repository.ts"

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

      expect(await player.client.gameplay.getPlayerView.query({ gameId: firstGameId })).toMatchObject({
        turn: 2,
      })

      expect(await player.client.gameplay.getPlayerView.query({ gameId: secondGameId })).toMatchObject({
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

      expect(await player.client.gameplay.getPlayerView.query({ gameId: failingGameId })).toMatchObject({
        turn: 1,
      })

      expect(await player.client.gameplay.getPlayerView.query({ gameId: successfulGameId })).toMatchObject({
        turn: 1,
      })
    })
  })

  describe("processNextDueTurn", () => {
    it("should build once and start collecting income from the new trade center on the next turn", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const { client } = await apiServer.createClient({ authenticated: true })
      const { createdGameId: gameId } = await client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })
      await client.games.startGame.mutate({ gameId })
      const initial = await client.gameplay.getPlayerView.query({ gameId })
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
      const afterBuild = await client.gameplay.getPlayerView.query({ gameId })
      await client.gameplay.updateReadiness.mutate({ gameId, turn: 2, isReady: true })
      await turnProcessor.processNextDueTurn()
      const next = await client.gameplay.getPlayerView.query({ gameId })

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

        const initial = await api.getPlayerView.query({ gameId })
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
        const yard = (await api.getPlayerView.query({ gameId })).buildings.find((building) => building.type === BuildingType.SHIPYARD)
        Assert.isDefined(yard)
        for (const turn of [2, 3]) {
          await api.submitOrder.mutate({ gameId, turn, type: OrderType.BUILD_SHIP, shipType: ShipType.COLONY, shipyardId: yard.id })
          await finishTurn(turn)
        }
        const ships = (await api.getPlayerView.query({ gameId })).ships.filter((ship) => ship.type === ShipType.COLONY)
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
        const arrived = await api.getPlayerView.query({ gameId })
        for (const ship of ships) {
          await api.submitOrder.mutate({ gameId, turn: 5, type: OrderType.CLAIM_PLANET, shipId: ship.id })
        }

        // Act
        await finishTurn(5)
        const claimed = await api.getPlayerView.query({ gameId })
        await api.submitOrder.mutate({
          gameId,
          turn: 6,
          type: OrderType.BUILD_STRUCTURE,
          buildingType: BuildingType.MINE,
          planetId: target.id,
          area: 2,
        })
        await finishTurn(6)
        const built = await api.getPlayerView.query({ gameId })

        // Assert
        expectClaimedPlanets(claimed, [target, secondTarget], { ownerPlayerId: initial.player.id, observedTurn: TurnNumber.create(6) })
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
      const initialPlayerView = await player.client.gameplay.getPlayerView.query({ gameId: createdGameId })

      const { turnProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })

      // Act
      clock.increment({ time: turnInterval })
      await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
      await turnProcessor.processNextDueTurn()

      // Assert
      const playerView = await player.client.gameplay.getPlayerView.query({ gameId: createdGameId })
      expect(playerView).toStrictEqual<typeof playerView>({
        ...initialPlayerView,
        galaxy: {
          systems: initialPlayerView.galaxy.systems.map(({ star, planets }) => ({
            star: afterIdleTurn(star),
            planets: planets.map(afterIdleTurn),
          })),
        },
        player: { ...initialPlayerView.player, credits: Credits.create(105) },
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
      expect(await player.client.gameplay.getPlayerView.query({ gameId: laterGameId })).toMatchObject({
        turn: 1,
      })

      expect(await player.client.gameplay.getPlayerView.query({ gameId: earlierGameId })).toMatchObject({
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
      expect(await player.client.gameplay.getPlayerView.query({ gameId })).toMatchObject({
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
      expect(await player.client.gameplay.getPlayerView.query({ gameId: failingGameId })).toMatchObject({
        turn: 1,
      })

      expect(await player.client.gameplay.getPlayerView.query({ gameId: successfulGameId })).toMatchObject({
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
      const playerViewAfterFailedSave = await player.client.gameplay.getPlayerView.query({ gameId: createdGameId })

      turnsRepository.shouldFail = false
      await turnsRepository.resetProcessingAttempt(turnToProcess)
      const retriedProcessingResult = await turnProcessor.processNextDueTurn()
      const playerViewAfterRetry = await player.client.gameplay.getPlayerView.query({ gameId: createdGameId })

      // Assert
      expect(failedProcessingResult).toBe("failed")
      expect(playerViewAfterFailedSave).toMatchObject({
        turn: 1,
      })
      expect(retriedProcessingResult).toBe("processed")
      expect(playerViewAfterRetry).toMatchObject({
        turn: 2,
      })
    })
  })
})

function selectClaimTargets(view: PlayerView, secondTargetIndex: number): { home: Planet; target: Planet; secondTarget: Planet } {
  const home = view.galaxy.systems
    .flatMap(({ planets }) => planets)
    .find((planet) => planet.state !== ObservationState.UNKNOWN && planet.ownerPlayerId === view.player.id)
  Assert.isDefined(home)
  const system = view.galaxy.systems.find(({ star }) => star.id === home.starId)
  Assert.isDefined(system)

  const targets = system.planets.filter((planet) => planet.id !== home.id)
  const target = targets[0]
  const secondTarget = targets[secondTargetIndex]
  Assert.isDefined(target)
  Assert.isDefined(secondTarget)
  return { home, target, secondTarget }
}

function expectClaimedPlanets(
  view: PlayerView,
  targets: readonly Planet[],
  expected: Pick<KnownPlanet, "ownerPlayerId" | "observedTurn">,
): void {
  const planets = view.galaxy.systems.flatMap(({ planets }) => planets)
  for (const target of targets) {
    expect(planets.find(({ id }) => id === target.id)).toStrictEqual({ ...target, ...expected })
  }
}

function afterIdleTurn<T extends { state: ObservationState }>(body: T): T {
  return body.state === ObservationState.VISIBLE ? { ...body, observedTurn: TurnNumber.create(2) } : body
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
