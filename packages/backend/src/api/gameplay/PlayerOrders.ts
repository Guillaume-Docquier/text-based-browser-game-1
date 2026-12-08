import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { SubmittedOrderSchema } from "shared/domain/orders/SubmittedOrder.ts"
import { z } from "zod"
import { makeStream } from "#api/makeStream.ts"

export type PlayerOrders = z.infer<typeof PlayerOrdersSchema>
export const PlayerOrdersSchema = z.object({
  turn: TurnNumberSchema,
  orders: z.array(SubmittedOrderSchema),
  settings: z.strictObject({}),
})

export const PlayerOrdersStreamSchema = makeStream(PlayerOrdersSchema)
