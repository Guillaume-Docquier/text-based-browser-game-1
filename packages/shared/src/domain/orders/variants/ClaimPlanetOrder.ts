import { z } from "zod"
import { makeOrder } from "#shared/domain/orders/makeOrder.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type ClaimPlanetOrder = z.infer<typeof ClaimPlanetOrderSchema>
export const ClaimPlanetOrderSchema = makeOrder({
  type: OrderType.CLAIM_PLANET,
  payload: z.object({}),
})
