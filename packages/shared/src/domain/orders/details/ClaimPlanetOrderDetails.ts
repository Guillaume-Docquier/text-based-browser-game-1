import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"

export type ClaimPlanetOrderDetails = z.infer<typeof ClaimPlanetOrderDetailsSchema>
export const ClaimPlanetOrderDetailsSchema = z.object({
  type: z.literal(OrderType.CLAIM_PLANET),
  details: z.object({}),
})
