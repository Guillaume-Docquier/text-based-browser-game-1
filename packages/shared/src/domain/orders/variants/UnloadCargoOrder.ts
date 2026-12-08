import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type UnloadCargoOrder = z.infer<typeof UnloadCargoOrderSchema>
export const UnloadCargoOrderSchema = z.object({
  type: z.literal(OrderType.UNLOAD_CARGO),
})
