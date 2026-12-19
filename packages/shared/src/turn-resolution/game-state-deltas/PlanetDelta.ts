import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"

export type PlanetDelta = {
  id: PlanetId
  ownerPlayerId?: PlayerId
}

export const PlanetDelta = {
  create: (id: PlanetId): PlanetDelta => ({ id }),
}
