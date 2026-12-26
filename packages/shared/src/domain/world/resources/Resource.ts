import { z } from "zod"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ResourceIdSchema } from "./ResourceId.ts"
import { ResourceTypeSchema } from "./ResourceType.ts"

export const ResourceSchema = z
  .object({
    id: ResourceIdSchema,
    type: ResourceTypeSchema,
    planetId: PlanetIdSchema,
  })
  .readonly()
export type Resource = z.infer<typeof ResourceSchema>
