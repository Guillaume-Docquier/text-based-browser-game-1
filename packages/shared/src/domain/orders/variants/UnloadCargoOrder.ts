import { z } from "zod"
import { makeOrder } from "#shared/domain/orders/makeOrder.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type UnloadCargoOrder = z.infer<typeof UnloadCargoOrderSchema>
export const UnloadCargoOrderSchema = makeOrder({
  type: OrderType.UNLOAD_CARGO,
  payload: z.object({}),
})
