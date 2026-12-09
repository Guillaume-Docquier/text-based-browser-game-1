import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type BuildShipOrderDetails = z.infer<typeof BuildShipOrderDetailsSchema>
export const BuildShipOrderDetailsSchema = z.object({
  type: z.literal(OrderType.BUILD_SHIP),
  details: z.object({}),
})
