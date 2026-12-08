import { SubmittedOrderSchema } from "shared/domain/orders/SubmittedOrder.ts"
import type { z } from "zod"

export const SubmitOrderCommandSchema = SubmittedOrderSchema.pick({
  gameId: true,
  turn: true,
  order: true,
})
export type SubmitOrderCommand = z.infer<typeof SubmitOrderCommandSchema>
