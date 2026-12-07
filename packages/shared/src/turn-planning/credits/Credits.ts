import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"

export type Credits = Branded<"Credits", number>
export const CreditsSchema = z
  .int()
  .nonnegative()
  .transform(branded<Credits>)

export const Credits = {
  STARTING_BALANCE: typedParse(CreditsSchema, 100),
  Cost: (amount: number): Credits => typedParse(CreditsSchema, Math.ceil(amount)),
  Income: (amount: number): Credits => typedParse(CreditsSchema, Math.floor(amount)),
}
