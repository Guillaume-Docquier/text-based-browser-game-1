import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ResourceIdSchema } from "#shared/domain/world/resources/ResourceId.ts"

export type DonateResourceOrderDetails = z.infer<typeof DonateResourceOrderDetailsSchema>
export const DonateResourceOrderDetailsSchema = z.object({
  type: z.literal(OrderType.DONATE_RESOURCE),
  planetId: PlanetIdSchema,
  resourceIds: z.array(ResourceIdSchema),
})
