import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { z } from "zod"

export const ResourceIdSchema = z.uuid().transform(branded<ResourceId>)
export type ResourceId = Branded<"ResourceId", string>
export const ResourceId = {
  create: (id = v4()): ResourceId => typedParse(ResourceIdSchema, id),
}
