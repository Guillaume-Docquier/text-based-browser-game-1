import { z } from "zod"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingTypeSchema } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumberSchema } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

export type ConstructionOrder = Extract<Order, { type: typeof OrderType.BUILD_STRUCTURE }>
export type BuildStructureOrderDetails = z.infer<typeof BuildStructureOrderDetailsSchema>
export const BuildStructureOrderDetailsSchema = z.object({
  type: z.literal(OrderType.BUILD_STRUCTURE),
  planetId: PlanetIdSchema,
  area: AreaNumberSchema,
  buildingType: BuildingTypeSchema,
})
