import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type AreaNumber = Branded<"Area", number>
export const AreaNumberSchema = z
  .int()
  .positive()
  .transform(branded<AreaNumber>)
