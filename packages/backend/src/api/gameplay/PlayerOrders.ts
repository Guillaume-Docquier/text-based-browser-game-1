import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { OrderSchema } from "shared/domain/orders/Order.ts"
import { z } from "zod"

export type PlayerOrders = z.infer<typeof PlayerOrdersSchema>
export const PlayerOrdersSchema = z.object({
  turn: TurnNumberSchema,
  orders: z.array(OrderSchema),
})
