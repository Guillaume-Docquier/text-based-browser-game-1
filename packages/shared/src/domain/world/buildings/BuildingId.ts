import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type BuildingId = Branded<"BuildingId", string>
export const BuildingIdSchema = z.string().transform(branded<BuildingId>)
