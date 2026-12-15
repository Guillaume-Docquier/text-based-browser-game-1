import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { z } from "zod"

export const BuildingIdSchema = z.uuid().transform(branded<BuildingId>)
export type BuildingId = Branded<"BuildingId", string>
export const BuildingId = {
  create: (id = v4()): BuildingId => typedParse(BuildingIdSchema, id),
}
