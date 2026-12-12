import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { EffectType } from "#shared/game-rules/effects/EffectType.ts"

export type ConstructBuildingEffect = {
  type: typeof EffectType.CONSTRUCT_BUILDING
  building: Building
}

export const ConstructBuildingEffect = {
  create: (building: Building): ConstructBuildingEffect => ({ type: EffectType.CONSTRUCT_BUILDING, building }),
}
