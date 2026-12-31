import { z } from "zod"
import { InventoryRefSchema } from "#shared/domain/world/InventoryRef.ts"
import { ResourceIdSchema } from "./ResourceId.ts"
import { ResourceTypeSchema } from "./ResourceType.ts"

export const ResourceSchema = z
  .object({
    id: ResourceIdSchema,
    type: ResourceTypeSchema,
    location: InventoryRefSchema,
  })
  .readonly()
export type Resource = z.infer<typeof ResourceSchema>
