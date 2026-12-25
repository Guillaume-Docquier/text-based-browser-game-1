import { BuildingDetailsSchema } from "shared/domain/world/buildings/BuildingDetails.ts"
import { BuildingIdSchema } from "shared/domain/world/buildings/BuildingId.ts"
import { AreaNumberSchema } from "shared/domain/world/planets/AreaNumber.ts"
import { PlanetIdSchema } from "shared/domain/world/planets/PlanetId.ts"
import { z } from "zod"

export type BuildingView = z.infer<typeof BuildingViewSchema>
export const BuildingViewSchema = z.intersection(
  z.object({
    id: BuildingIdSchema,
    planetId: PlanetIdSchema,
    area: AreaNumberSchema,
  }),
  BuildingDetailsSchema,
)
