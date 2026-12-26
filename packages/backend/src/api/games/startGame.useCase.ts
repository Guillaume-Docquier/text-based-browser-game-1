import { Assert, Datetime, type Logger, mulberry32Prng, Result, Rng, Timer, UInt32 } from "@guillaume-docquier/tools-ts"
import type { AccountId } from "shared/domain/accounts/AccountId.ts"
import type { GameState } from "shared/domain/games/GameState.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { PlanetObservation } from "shared/domain/observations/PlanetObservation.ts"
import { StarObservation } from "shared/domain/observations/StarObservation.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import type { Building } from "shared/domain/world/buildings/Building.ts"
import { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { Galaxy } from "shared/domain/world/Galaxy.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import type { Planet } from "shared/domain/world/planets/Planet.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { StarPreset } from "shared/domain/world/stars/StarPreset.ts"
import { computeFogOfWarUpdates, type PlayerFogOfWarUpdate } from "shared/fog-of-war/computeFogOfWarUpdates.ts"
import { createGalaxy } from "shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "shared/galaxy-creation/GalaxyCreationSettings.ts"
import { CreditRules } from "shared/game-rules/credits/CreditRules.ts"
import type { Clock } from "#lib/Clock.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GameForStart, GamesRepository, StartGameModel } from "./games.repository.ts"
import type { StartGameCommand } from "./startGame.command.ts"
import { StartGameError, StartGameRollbackError } from "./startGame.error.ts"

export class StartGameUseCase {
  private readonly logger: Logger
  private readonly clock: Clock
  private readonly gamesRepository: GamesRepository
  private readonly createTransaction: CreateTransaction

  public constructor({
    logger,
    clock,
    gamesRepository,
    createTransaction,
  }: {
    logger: Logger
    clock: Clock
    gamesRepository: GamesRepository
    createTransaction: CreateTransaction
  }) {
    this.logger = logger.child({ scope: "start-game-use-case" })
    this.clock = clock
    this.gamesRepository = gamesRepository
    this.createTransaction = createTransaction
  }

  public async execute(
    { gameId }: StartGameCommand,
    { requesterAccountId }: { requesterAccountId: AccountId },
  ): Promise<Result<void, StartGameError>> {
    const startGameResult = await this.createTransaction(async (tx) => {
      const gameForStart = await this.gamesRepository.getGameForStart({ gameId }, tx)

      if (gameForStart.createdByAccountId !== requesterAccountId) {
        throw new StartGameRollbackError(StartGameError.NOT_GAME_CREATOR)
      }

      if (gameForStart.status !== GameStatus.WAITING_FOR_PLAYERS && gameForStart.status !== GameStatus.READY_TO_START) {
        throw new StartGameRollbackError(StartGameError.INVALID_GAME_STATUS)
      }

      const startedAt = this.clock.now()
      const turnEndsAt = Datetime.increment({ date: startedAt, time: gameForStart.turnInterval })

      const galaxy = makeGalaxy(gameForStart, this.logger)
      const startingWorld = makeStartingWorld(gameForStart, galaxy)

      await this.gamesRepository.startGame(
        {
          context: gameForStart,
          status: GameStatus.IN_PROGRESS,
          startedAt,
          turnEndsAt,
          rngState: { generatorState: UInt32.random(), spareNormal: null },
          galaxy,
          ...startingWorld,
        },
        tx,
      )
    })

    if (Result.isFailure(startGameResult)) {
      this.logger.error("Could not start game", { gameId, requesterAccountId, error: startGameResult.error })
      if (startGameResult.error instanceof StartGameRollbackError) {
        return Result.Failure(startGameResult.error.code)
      }

      return Result.Failure(StartGameError.UNKNOWN)
    }

    return startGameResult
  }
}

function makeGalaxy(gameForStart: GameForStart, logger: Logger): Galaxy {
  const startTime = Timer.start()
  const rng = Rng.create(mulberry32Prng(gameForStart.mapGenerationSeed))
  const galaxy = createGalaxy({
    galaxyCreationSettings: GalaxyCreationSettings,
    playerIds: gameForStart.players.map((player) => player.id),
    rng,
  })
  logger.debug("Generated galaxy", { elapsedTime: Timer.since(startTime) })

  return galaxy
}

function makeStartingWorld(
  gameForStart: GameForStart,
  galaxy: Galaxy,
): Pick<StartGameModel, "turn" | "ships" | "buildings" | "startingCredits" | "fogOfWarUpdates"> {
  const planets = galaxy.systems.flatMap((system) => system.planets)
  const homePlanets = planets.filter((planet) => planet.ownerPlayerId !== null)

  const turn = TurnNumber.create(1)
  const ships = homePlanets.flatMap(makeStartingShips)
  const buildings = homePlanets.flatMap(makeStartingBuildings)
  const startingCredits = CreditRules.STARTING_BALANCE
  const fogOfWarUpdates = makeStartingObservations(
    {
      gameId: gameForStart.gameId,
      turn,
      players: gameForStart.players.map((player) => ({ ...player, credits: startingCredits })),
      stars: galaxy.systems.map(({ star }) => star),
      planets,
      ships,
      buildings,
      orders: [],
      inventory: [],
    },
    galaxy,
    buildings,
  )

  return {
    turn,
    ships,
    buildings,
    startingCredits,
    fogOfWarUpdates,
  }
}

function makeStartingBuildings(homePlanet: Planet): Building[] {
  Assert.isDefined(homePlanet.ownerPlayerId)
  return [
    { id: BuildingId.create(), planetId: homePlanet.id, area: AreaNumber.create(1), type: BuildingType.COMMAND_CENTER },
    { id: BuildingId.create(), planetId: homePlanet.id, area: AreaNumber.create(2), type: BuildingType.TRADE_CENTER },
  ]
}

function makeStartingShips(homePlanet: Planet): Ship[] {
  Assert.isDefined(homePlanet.ownerPlayerId)
  return [
    {
      id: ShipId.create(),
      x: homePlanet.x,
      y: homePlanet.y,
      ownerPlayerId: homePlanet.ownerPlayerId,
      type: ShipType.TRANSPORT,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: homePlanet.id }) }),
    },
  ]
}

function makeStartingObservations(gameState: GameState, galaxy: Galaxy, buildings: Building[]): readonly PlayerFogOfWarUpdate[] {
  const fogOfWarUpdates = computeFogOfWarUpdates(gameState, [])

  const sol = galaxy.systems.find(({ star }) => star.preset === StarPreset.SOL)
  Assert.isDefined(sol)

  const sunObservation = StarObservation.full({ star: sol.star, observedTurn: gameState.turn, visibleAtObservation: false })
  const solarPlanetEntries = sol.planets.map((planet) => {
    const observation = PlanetObservation.full({
      planet,
      buildings: buildings.filter((building) => building.planetId === planet.id),
      observedTurn: gameState.turn,
      visibleAtObservation: false,
    })
    return [planet.id, observation] as const
  })

  for (const { starObservations, planetObservations } of fogOfWarUpdates) {
    if (!starObservations.some(({ starId }) => starId === sunObservation.starId)) {
      starObservations.push(sunObservation)
    }

    const missingSolarPlanets = new Map(solarPlanetEntries)
    for (const { planetId } of planetObservations) {
      missingSolarPlanets.delete(planetId)
    }
    planetObservations.push(...missingSolarPlanets.values())
  }

  return fogOfWarUpdates
}
