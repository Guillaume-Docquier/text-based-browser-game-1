import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { EffectType } from "#shared/game-rules/effects/EffectType.ts"

export type ConstructBuildingEffect = { type: typeof EffectType.CONSTRUCT_BUILDING; building: Omit<Building, "id"> }
