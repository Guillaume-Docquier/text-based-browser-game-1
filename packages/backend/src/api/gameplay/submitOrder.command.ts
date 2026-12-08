import { OrderSubmissionSchema } from "shared/domain/orders/Order.ts"
import type { z } from "zod"

export const SubmitOrderCommandSchema = OrderSubmissionSchema
export type SubmitOrderCommand = z.infer<typeof SubmitOrderCommandSchema>
