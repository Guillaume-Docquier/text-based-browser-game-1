import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { ResourceIdSchema } from "#shared/domain/world/resources/ResourceId.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/ShipId.ts"

export type LoadCargoOrderDetails = z.infer<typeof LoadCargoOrderDetailsSchema>
export const LoadCargoOrderDetailsSchema = z.object({
  type: z.literal(OrderType.LOAD_CARGO),
  shipId: ShipIdSchema,
  cargoIds: z.array(ResourceIdSchema),
})
