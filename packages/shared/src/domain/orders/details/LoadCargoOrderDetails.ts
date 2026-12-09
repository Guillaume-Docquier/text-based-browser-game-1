import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type LoadCargoOrderDetails = z.infer<typeof LoadCargoOrderDetailsSchema>
export const LoadCargoOrderDetailsSchema = z.object({
  type: z.literal(OrderType.LOAD_CARGO),
  details: z.object({}),
})
