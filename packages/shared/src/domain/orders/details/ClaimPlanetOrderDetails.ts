import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/ShipId.ts"

export type ClaimPlanetOrderDetails = z.infer<typeof ClaimPlanetOrderDetailsSchema>
export const ClaimPlanetOrderDetailsSchema = z.object({
  type: z.literal(OrderType.CLAIM_PLANET),
  shipId: ShipIdSchema,
})
