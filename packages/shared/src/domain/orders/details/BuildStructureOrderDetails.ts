import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingTypeSchema } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumberSchema } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

export type BuildStructureOrderDetails = z.infer<typeof BuildStructureOrderDetailsSchema>
export const BuildStructureOrderDetailsSchema = z.object({
  type: z.literal(OrderType.BUILD_STRUCTURE),
  details: z.object({ planetId: PlanetIdSchema, area: AreaNumberSchema, buildingType: BuildingTypeSchema }),
})
