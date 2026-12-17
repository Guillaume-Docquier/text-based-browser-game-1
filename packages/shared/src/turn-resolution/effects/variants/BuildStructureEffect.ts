import type { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import type { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"

export type BuildStructureEffect = {
  type: typeof EffectType.BUILD_STRUCTURE
  sourceRef: string
  planetId: PlanetId
  area: AreaNumber
  buildingType: BuildingType
}
export const BuildStructureEffect = {
  create: ({ sourceRef, planetId, area, buildingType }: Omit<BuildStructureEffect, "type">): BuildStructureEffect => ({
    type: EffectType.BUILD_STRUCTURE,
    sourceRef,
    planetId,
    area,
    buildingType,
  }),
}
