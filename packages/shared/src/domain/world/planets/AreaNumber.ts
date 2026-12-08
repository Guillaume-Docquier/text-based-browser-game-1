import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"

export const AreaNumberSchema = z
  .int()
  .positive()
  .transform(branded<AreaNumber>)
export type AreaNumber = Branded<"Area", number>
export const AreaNumber = {
  create: (areaNumber: number): AreaNumber => typedParse(AreaNumberSchema, areaNumber),
}
