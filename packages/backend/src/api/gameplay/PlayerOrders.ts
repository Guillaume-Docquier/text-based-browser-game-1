import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { OrderSchema } from "shared/domain/orders/Order.ts"
import { OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { z } from "zod"
import { snapshotStream } from "./snapshotStream.ts"

export const PlayerOrdersSchema = z.object({
  turn: TurnNumberSchema,
  orders: z.array(OrderSchema.and(z.object({ id: OrderIdSchema }))),
  settings: z.strictObject({}),
})
export type PlayerOrders = z.infer<typeof PlayerOrdersSchema>
export const PlayerOrdersStreamSchema = snapshotStream(PlayerOrdersSchema)
