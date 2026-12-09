import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type UnloadCargoOrderDetails = z.infer<typeof UnloadCargoOrderDetailsSchema>
export const UnloadCargoOrderDetailsSchema = z.object({
  type: z.literal(OrderType.UNLOAD_CARGO),
  details: z.object({}),
})
