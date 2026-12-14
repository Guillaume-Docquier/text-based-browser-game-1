import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { z } from "zod"

export const PlanetIdSchema = z.string().transform(branded<PlanetId>)
export type PlanetId = Branded<"PlanetId", string>
export const PlanetId = {
  create: (id = v4()): PlanetId => typedParse(PlanetIdSchema, id),
}
