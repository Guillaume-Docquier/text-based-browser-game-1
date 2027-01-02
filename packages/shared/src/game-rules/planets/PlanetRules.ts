import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"

export const PlanetRules = {
  cargoSlots: Infinity,
  scanRange: (viewerId: PlayerId, planet: Pick<Planet, "ownerPlayerId">): number => (viewerId === planet.ownerPlayerId ? 3 : 0),
}
