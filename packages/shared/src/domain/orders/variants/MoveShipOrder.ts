import { z } from "zod"
import { makeOrder } from "#shared/domain/orders/makeOrder.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type MoveShipOrder = z.infer<typeof MoveShipOrderSchema>
export const MoveShipOrderSchema = makeOrder({
  type: OrderType.MOVE_SHIP,
  payload: z.object({}),
})
