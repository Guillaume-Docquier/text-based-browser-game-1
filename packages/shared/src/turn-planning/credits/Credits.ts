import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"

export type Credits = Branded<"Credits", number>
export const CreditsSchema = z
  .int()
  .nonnegative()
  .transform(branded<Credits>)

export const STARTING_CREDITS = typedParse(CreditsSchema, 100)

export function creditCost(amount: number): Credits {
  return typedParse(CreditsSchema, Math.ceil(amount))
}

export function creditIncome(amount: number): Credits {
  return typedParse(CreditsSchema, Math.floor(amount))
}
