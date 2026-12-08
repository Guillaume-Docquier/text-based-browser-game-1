import { z } from "zod"
import { makeOrder } from "#shared/domain/orders/makeOrder.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type BuildShipOrder = z.infer<typeof BuildShipOrderSchema>
export const BuildShipOrderSchema = makeOrder({
  type: OrderType.BUILD_SHIP,
  payload: z.object({}),
})
