import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { EntityDelta } from "./EntityDelta.ts"

export type PlanetDelta = EntityDelta<Planet, "metalDeposit" | "ownerPlayerId">

export const PlanetDelta = {
  create: (id: PlanetId): PlanetDelta => ({ id }),
}
