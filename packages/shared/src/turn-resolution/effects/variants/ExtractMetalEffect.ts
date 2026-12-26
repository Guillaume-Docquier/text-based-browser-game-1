import type { NonNegativeInteger } from "#shared/domain/NonNegativeInteger.ts"
import type { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"

export type ExtractMetalEffect = {
  type: typeof EffectType.EXTRACT_METAL
  sourceRef: BuildingId
  planetId: PlanetId
  amount: NonNegativeInteger
}
export const ExtractMetalEffect = {
  create: (details: Omit<ExtractMetalEffect, "type">): ExtractMetalEffect => ({ type: EffectType.EXTRACT_METAL, ...details }),
}
