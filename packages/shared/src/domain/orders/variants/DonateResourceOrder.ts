import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type DonateResourceOrder = z.infer<typeof DonateResourceOrderSchema>
export const DonateResourceOrderSchema = z.object({
  type: z.literal(OrderType.DONATE_RESOURCE),
})
