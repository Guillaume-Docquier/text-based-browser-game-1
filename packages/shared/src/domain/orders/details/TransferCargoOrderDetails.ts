import { z } from "zod"
import { InventoryRefSchema } from "#shared/domain/world/InventoryRef.ts"
import { ResourceIdSchema } from "#shared/domain/world/resources/ResourceId.ts"
import { OrderType } from "../OrderType.ts"

export const TransferCargoOrderDetailsSchema = z.object({
  type: z.literal(OrderType.TRANSFER_CARGO),
  from: InventoryRefSchema,
  to: InventoryRefSchema,
  resourceIds: z.array(ResourceIdSchema),
})
export type TransferCargoOrderDetails = z.infer<typeof TransferCargoOrderDetailsSchema>
