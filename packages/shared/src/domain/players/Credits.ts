import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"

export type Credits = Branded<"Credits", number>
export const CreditsSchema = z
  .int()
  .nonnegative()
  .transform(branded<Credits>)
export const Credits = {
  create: (amount: number): Credits => typedParse(CreditsSchema, amount),
}
