import { z } from "zod"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "#shared/domain/games/TurnNumber.ts"
import { OrderSchema } from "#shared/domain/orders/Order.ts"
import { OrderIdSchema } from "#shared/domain/orders/OrderId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"

export type SubmittedOrder = z.infer<typeof SubmittedOrderSchema>
export const SubmittedOrderSchema = z.object({
  gameId: GameIdSchema,
  id: OrderIdSchema,
  turn: TurnNumberSchema,
  playerId: PlayerIdSchema,
  order: OrderSchema,
})
