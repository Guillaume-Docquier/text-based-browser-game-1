import { z } from "zod"
import { BuildingIdSchema } from "#shared/domain/world/buildings/BuildingId.ts"
import type { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumberSchema } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer the object schema so variants can extend it.
export function makeBuilding<TBuildingType extends BuildingType>(type: TBuildingType) {
  return z.object({
    type: z.literal(type),
    id: BuildingIdSchema,
    planetId: PlanetIdSchema,
    area: AreaNumberSchema,
  })
}
