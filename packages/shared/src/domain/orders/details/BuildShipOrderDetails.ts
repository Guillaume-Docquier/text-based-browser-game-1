import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingIdSchema } from "#shared/domain/world/buildings/BuildingId.ts"
import { ShipTypeSchema } from "#shared/domain/world/ships/ShipType.ts"

export type BuildShipOrderDetails = z.infer<typeof BuildShipOrderDetailsSchema>
export const BuildShipOrderDetailsSchema = z.object({
  type: z.literal(OrderType.BUILD_SHIP),
  shipyardId: BuildingIdSchema,
  shipType: ShipTypeSchema,
})
