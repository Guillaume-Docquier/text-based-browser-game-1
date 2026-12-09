import { OrderContextSchema } from "shared/domain/orders/Order.ts"
import { OrderDetailsSchema } from "shared/domain/orders/OrderDetails.ts"
import { z } from "zod"

export const SubmitOrderCommandSchema = z.intersection(OrderContextSchema.pick({ gameId: true, turn: true }), OrderDetailsSchema)
export type SubmitOrderCommand = z.infer<typeof SubmitOrderCommandSchema>
