import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type DonateResourceOrderDetails = z.infer<typeof DonateResourceOrderDetailsSchema>
export const DonateResourceOrderDetailsSchema = z.object({
  type: z.literal(OrderType.DONATE_RESOURCE),
  details: z.object({}),
})
