import { OrderIdSchema, SubmitOrderSchema } from "shared/game-rules/Order.ts"
import type { z } from "zod"

export const CancelOrderSchema = SubmitOrderSchema.omit({ payload: true }).extend({ orderId: OrderIdSchema })
export type CancelOrder = z.infer<typeof CancelOrderSchema>
