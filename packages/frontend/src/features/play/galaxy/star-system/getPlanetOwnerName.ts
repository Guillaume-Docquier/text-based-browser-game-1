import type { PlanetView, GameDetailsPlayer } from "@api-types"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"

export function getPlanetOwnerName(planet: PlanetView, players: readonly GameDetailsPlayer[]): string | undefined {
  if (planet.state === ObservationState.UNKNOWN || planet.ownerPlayerId === null) {
    return undefined
  }

  const owner = players.find(({ id }) => id === planet.ownerPlayerId)
  return owner?.alias ?? `Player ${planet.ownerPlayerId}`
}
