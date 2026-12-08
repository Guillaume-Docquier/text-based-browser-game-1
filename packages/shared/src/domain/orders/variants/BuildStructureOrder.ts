import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingTypeSchema } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumberSchema } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

export type BuildStructureOrder = z.infer<typeof BuildStructureOrderSchema>
export const BuildStructureOrderSchema = z.object({
  type: z.literal(OrderType.BUILD_STRUCTURE),
  planetId: PlanetIdSchema,
  area: AreaNumberSchema,
  buildingType: BuildingTypeSchema,
})
