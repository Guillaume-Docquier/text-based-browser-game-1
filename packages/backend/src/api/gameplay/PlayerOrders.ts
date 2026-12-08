import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { OrderSchema } from "shared/domain/orders/Order.ts"
import { z } from "zod"
import { makeStream } from "#api/makeStream.ts"

export type PlayerOrders = z.infer<typeof PlayerOrdersSchema>
export const PlayerOrdersSchema = z.object({
  turn: TurnNumberSchema,
  orders: z.array(OrderSchema),
  settings: z.strictObject({}),
})

export const PlayerOrdersStreamSchema = makeStream(PlayerOrdersSchema)
