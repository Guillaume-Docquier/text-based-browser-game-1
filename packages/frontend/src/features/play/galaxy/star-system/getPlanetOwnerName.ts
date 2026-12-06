import type { Planet, Player } from "@api-types"

export function getPlanetOwnerName(planet: Planet, players: readonly Player[]): string | undefined {
  if (planet.ownerPlayerId === null) {
    return undefined
  }

  const owner = players.find(({ id }) => id === planet.ownerPlayerId)
  return owner?.alias ?? `Player ${planet.ownerPlayerId}`
}
