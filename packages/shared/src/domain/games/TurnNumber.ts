import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type TurnNumber = Branded<"Turn", number>
export const TurnNumberSchema = z
  .int()
  .positive()
  .transform(branded<TurnNumber>)
