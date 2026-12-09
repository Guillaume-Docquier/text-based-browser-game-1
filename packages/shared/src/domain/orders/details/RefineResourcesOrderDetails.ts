import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingIdSchema } from "#shared/domain/world/buildings/BuildingId.ts"
import { ResourceIdSchema } from "#shared/domain/world/resources/ResourceId.ts"
import { ResourceOwnershipSchema } from "#shared/domain/world/resources/ResourceOwnership.ts"

export type RefineResourcesOrderDetails = z.infer<typeof RefineResourcesOrderDetailsSchema>
export const RefineResourcesOrderDetailsSchema = z.object({
  type: z.literal(OrderType.REFINE_RESOURCES),
  buildingId: BuildingIdSchema,
  resourceIds: z.array(ResourceIdSchema),
  outputOwnership: ResourceOwnershipSchema,
})
