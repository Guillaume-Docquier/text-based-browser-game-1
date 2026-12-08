import { z } from "zod"
import { makeOrder } from "#shared/domain/orders/makeOrder.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type DonateResourceOrder = z.infer<typeof DonateResourceOrderSchema>
export const DonateResourceOrderSchema = makeOrder({
  type: OrderType.DONATE_RESOURCE,
  payload: z.object({}),
})
