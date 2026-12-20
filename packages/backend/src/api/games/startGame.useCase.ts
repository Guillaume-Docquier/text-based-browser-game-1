import { Assert, Datetime, type Logger, mulberry32Prng, Result, Rng, Timer, UInt32 } from "@guillaume-docquier/tools-ts"
import type { AccountId } from "shared/domain/accounts/AccountId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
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
import { createGalaxy } from "shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "shared/galaxy-creation/GalaxyCreationSettings.ts"
import { PlanetObservation, resolveVisibility, StarObservation } from "shared/visibility/resolveVisibility.ts"
import type { Clock } from "#lib/Clock.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GamesRepository, StartGameModel } from "./games.repository.ts"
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

      const startTime = Timer.start()
      const rng = Rng.create(mulberry32Prng(gameForStart.mapGenerationSeed))
      const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: gameForStart.playerIds, rng })
      this.logger.debug("Generated galaxy", { elapsedTime: Timer.since(startTime) })

      await this.gamesRepository.startGame(
        {
          context: gameForStart,
          status: GameStatus.IN_PROGRESS,
          startedAt,
          turnEndsAt,
          rngState: { generatorState: UInt32.random(), spareNormal: null },
          galaxy,
          ...startingWorld(galaxy, gameForStart.playerIds),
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

function startingWorld(
  galaxy: Galaxy,
  playerIds: readonly PlayerId[],
): Pick<StartGameModel, "turn" | "ships" | "buildings" | "visibility"> {
  const turn = TurnNumber.create(1)
  const planets = galaxy.systems.flatMap((system) => system.planets)
  const homePlanets = planets.filter((planet) => planet.ownerPlayerId !== null)
  const ships = homePlanets.map(startingTransport)
  const buildings = homePlanets.flatMap<Building>((planet) => [
    { id: BuildingId.create(), planetId: planet.id, area: AreaNumber.create(1), type: BuildingType.COMMAND_CENTER },
    { id: BuildingId.create(), planetId: planet.id, area: AreaNumber.create(2), type: BuildingType.TRADE_CENTER },
  ])
  const scans = resolveVisibility({
    turn,
    playerIds,
    stars: galaxy.systems.map(({ star }) => star),
    planets,
    ships,
    buildings,
    movements: [],
  })

  const sol = galaxy.systems.find(({ star }) => star.preset === StarPreset.SOL)
  Assert.isDefined(sol)
  const sun = StarObservation.create(sol.star, turn, false)
  const solarPlanets = sol.planets.map((planet) =>
    PlanetObservation.create(
      planet,
      buildings.filter((building) => building.planetId === planet.id),
      turn,
      false,
    ),
  )
  const visibility = scans.map(({ starObservations, planetObservations, ...player }) => ({
    ...player,
    starObservations: starObservations.some(({ starId }) => starId === sun.starId) ? starObservations : [...starObservations, sun],
    planetObservations: [
      ...planetObservations,
      ...solarPlanets.filter((solarPlanet) => !planetObservations.some(({ planetId }) => planetId === solarPlanet.planetId)),
    ],
  }))

  return { turn, ships, buildings, visibility }
}

function startingTransport({ id, x, y, ownerPlayerId }: Planet): Ship {
  Assert.isDefined(ownerPlayerId)
  return {
    id: ShipId.create(),
    x,
    y,
    ownerPlayerId,
    type: ShipType.TRANSPORT,
    navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: id }) }),
  }
}
