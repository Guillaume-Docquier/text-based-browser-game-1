import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type ClaimPlanetOrder = z.infer<typeof ClaimPlanetOrderSchema>
export const ClaimPlanetOrderSchema = z.object({
  type: z.literal(OrderType.CLAIM_PLANET),
})
