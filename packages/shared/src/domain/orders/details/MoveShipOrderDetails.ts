import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type MoveShipOrderDetails = z.infer<typeof MoveShipOrderDetailsSchema>
export const MoveShipOrderDetailsSchema = z.object({
  type: z.literal(OrderType.MOVE_SHIP),
  details: z.object({}),
})
