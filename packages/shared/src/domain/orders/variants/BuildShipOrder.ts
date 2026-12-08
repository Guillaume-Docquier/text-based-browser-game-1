import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type BuildShipOrder = z.infer<typeof BuildShipOrderSchema>
export const BuildShipOrderSchema = z.object({
  type: z.literal(OrderType.BUILD_SHIP),
})
