import { z } from "zod"
import { BuildingDetailsSchema } from "#shared/domain/world/buildings/BuildingDetails.ts"
import { BuildingIdSchema } from "#shared/domain/world/buildings/BuildingId.ts"
import { AreaNumberSchema } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

export type Building = z.infer<typeof BuildingSchema>
export const BuildingSchema = z.intersection(
  z.object({
    id: BuildingIdSchema,
    planetId: PlanetIdSchema,
    area: AreaNumberSchema,
  }),
  BuildingDetailsSchema,
)
