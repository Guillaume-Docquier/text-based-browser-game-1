import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type MoveShipOrder = z.infer<typeof MoveShipOrderSchema>
export const MoveShipOrderSchema = z.object({
  type: z.literal(OrderType.MOVE_SHIP),
})
