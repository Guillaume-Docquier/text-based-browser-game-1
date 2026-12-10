import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { CreditsSchema, type Credits } from "#shared/domain/players/Credits.ts"

export const CreditRules = {
  STARTING_BALANCE: typedParse(CreditsSchema, 100),
  cost: (amount: number): Credits => typedParse(CreditsSchema, Math.ceil(amount)),
  income: (amount: number): Credits => typedParse(CreditsSchema, Math.floor(amount)),
}
