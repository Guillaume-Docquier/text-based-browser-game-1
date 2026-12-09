import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { OrderSchema } from "shared/domain/orders/Order.ts"
import { z } from "zod"

export type OrdersForTurn = z.infer<typeof OrdersForTurnSchema>
export const OrdersForTurnSchema = z.object({
  turn: TurnNumberSchema,
  orders: z.array(OrderSchema),
})
