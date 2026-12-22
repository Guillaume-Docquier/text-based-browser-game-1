import type { Planet, Player } from "@api-types"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"

export function getPlanetOwnerName(planet: Planet, players: readonly Player[]): string | undefined {
  if (planet.state === ObservationState.UNKNOWN || planet.ownerPlayerId === null) {
    return undefined
  }

  const owner = players.find(({ id }) => id === planet.ownerPlayerId)
  return owner?.alias ?? `Player ${planet.ownerPlayerId}`
}
