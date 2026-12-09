import { z } from "zod"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "#shared/domain/games/TurnNumber.ts"
import { OrderDetailsSchema } from "#shared/domain/orders/OrderDetails.ts"
import { OrderIdSchema } from "#shared/domain/orders/OrderId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"

export const OrderContextSchema = z.object({
  gameId: GameIdSchema,
  id: OrderIdSchema,
  turn: TurnNumberSchema,
  playerId: PlayerIdSchema,
})

export type Order = z.infer<typeof OrderSchema>
export const OrderSchema = z.intersection(OrderContextSchema, OrderDetailsSchema)
