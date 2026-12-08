import { OrderSchema } from "shared/domain/orders/Order.ts"
import type { z } from "zod"

export const SubmitOrderCommandSchema = OrderSchema.pick({
  gameId: true,
  turn: true,
  details: true,
})
export type SubmitOrderCommand = z.infer<typeof SubmitOrderCommandSchema>
