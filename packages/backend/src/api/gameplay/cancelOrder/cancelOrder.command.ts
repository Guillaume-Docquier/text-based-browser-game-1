import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { z } from "zod"

export const CancelOrderCommandSchema = z.object({
  gameId: GameIdSchema,
  turn: TurnNumberSchema,
  orderId: OrderIdSchema,
})
export type CancelOrderCommand = z.infer<typeof CancelOrderCommandSchema>
