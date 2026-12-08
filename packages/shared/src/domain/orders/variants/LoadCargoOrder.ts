import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type LoadCargoOrder = z.infer<typeof LoadCargoOrderSchema>
export const LoadCargoOrderSchema = z.object({
  type: z.literal(OrderType.LOAD_CARGO),
})
