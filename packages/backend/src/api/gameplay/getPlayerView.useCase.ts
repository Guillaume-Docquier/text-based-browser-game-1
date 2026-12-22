import { Assert, Result } from "@guillaume-docquier/tools-ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ObservationRules } from "shared/game-rules/observations/ObservationRules.ts"
import type { PlayerView } from "#api/gameplay/PlayerView.ts"
import type { GameplayRepository, PlayerViewSnapshot } from "./gameplay.repository.ts"
import type { GetPlayerViewError } from "./getPlayerView.error.ts"
import type { GetPlayerViewQuery } from "./getPlayerView.query.ts"

export class GetPlayerViewUseCase {
  private readonly gameplayRepository: GameplayRepository

  public constructor({ gameplayRepository }: { gameplayRepository: GameplayRepository }) {
    this.gameplayRepository = gameplayRepository
  }

  public async execute(
    { gameId }: GetPlayerViewQuery,
    { playerId }: { playerId: PlayerId },
  ): Promise<Result<PlayerView, GetPlayerViewError>> {
    const snapshot = await this.gameplayRepository.getPlayerViewSnapshot({ gameId, playerId })
    if (Result.isFailure(snapshot)) {
      return snapshot
    }

    const { turn, player, opponents, stars, planets } = snapshot.value
    const planetsByStarId = Map.groupBy(
      planets.map((row) => projectPlanet(row, turn)),
      (planet) => planet.starId,
    )
    const systems = stars.map((row) => ({
      star: projectStar(row, turn),
      planets: planetsByStarId.get(row.star.id) ?? [],
    }))

    return Result.Success({
      gameId,
      turn,
      player,
      opponents,
      galaxy: { systems },
      buildings: planets.flatMap(({ observation }) => observation?.buildings ?? []),
      ships: projectShips(snapshot.value),
    })
  }
}

type SystemView = PlayerView["galaxy"]["systems"][number]

function projectStar({ star, observation }: PlayerViewSnapshot["stars"][number], turn: TurnNumber): SystemView["star"] {
  const state = ObservationRules.state(observation, turn)
  if (state === ObservationState.UNKNOWN) {
    return { ...star, state }
  }
  Assert.isDefined(observation)
  return { ...star, state, observedTurn: observation.observedTurn, name: observation.name, preset: observation.preset }
}

function projectPlanet({ planet, observation }: PlayerViewSnapshot["planets"][number], turn: TurnNumber): SystemView["planets"][number] {
  const state = ObservationRules.state(observation, turn)
  if (state === ObservationState.UNKNOWN) {
    return { ...planet, state }
  }
  Assert.isDefined(observation)
  const { observedTurn, name, preset, ownerPlayerId, biome, area, metalProduction, metalDeposit } = observation
  return { ...planet, state, observedTurn, name, preset, ownerPlayerId, biome, area, metalProduction, metalDeposit }
}

function projectShips({ player, stars, planets, ships }: PlayerViewSnapshot): PlayerView["ships"] {
  const starsById = new Map(stars.map(({ star }) => [star.id, star]))
  const planetsById = new Map(planets.map(({ planet }) => [planet.id, planet]))

  return ships.map((ship) => {
    if (ship.ownerPlayerId === player.id || ship.navigation.type === NavigationStateType.STATIONED) {
      return ship
    }

    const target = ship.navigation.destination
    const destination = target.type === BodyRefType.STAR ? starsById.get(target.starId) : planetsById.get(target.planetId)
    Assert.isDefined(destination)
    const dx = destination.x - ship.x
    const dy = destination.y - ship.y
    const orientationDegrees = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
    return { ...ship, navigation: { type: NavigationStateType.IN_TRANSIT, orientationDegrees } }
  })
}
