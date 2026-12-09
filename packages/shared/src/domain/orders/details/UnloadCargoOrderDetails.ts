import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { ResourceIdSchema } from "#shared/domain/world/resources/ResourceId.ts"
import { ResourceOwnershipSchema } from "#shared/domain/world/resources/ResourceOwnership.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/ShipId.ts"

export type UnloadCargoOrderDetails = z.infer<typeof UnloadCargoOrderDetailsSchema>
export const UnloadCargoOrderDetailsSchema = z.object({
  type: z.literal(OrderType.UNLOAD_CARGO),
  shipId: ShipIdSchema,
  cargoIds: z.array(ResourceIdSchema),
  unloadOwnership: ResourceOwnershipSchema,
})
