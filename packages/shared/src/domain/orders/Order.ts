import { z } from "zod"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "#shared/domain/games/TurnNumber.ts"
import { OrderDetailsSchema } from "#shared/domain/orders/OrderDetails.ts"
import { OrderIdSchema } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import { CreditsSchema } from "#shared/domain/players/Credits.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"

export const OrderContextSchema = z.object({
  gameId: GameIdSchema,
  id: OrderIdSchema,
  cost: CreditsSchema,
  turn: TurnNumberSchema,
  playerId: PlayerIdSchema,
})

export const OrderSchema = z.intersection(OrderContextSchema, OrderDetailsSchema)
export type Order = z.infer<typeof OrderSchema>
export type OrderOfType<T extends OrderType> = Extract<Order, { type: T }>
