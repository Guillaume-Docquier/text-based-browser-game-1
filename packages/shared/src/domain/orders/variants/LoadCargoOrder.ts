import { z } from "zod"
import { makeOrder } from "#shared/domain/orders/makeOrder.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type LoadCargoOrder = z.infer<typeof LoadCargoOrderSchema>
export const LoadCargoOrderSchema = makeOrder({
  type: OrderType.LOAD_CARGO,
  payload: z.object({}),
})
