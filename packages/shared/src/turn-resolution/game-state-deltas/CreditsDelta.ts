import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"

export type CreditsDelta = Branded<"CreditsDelta", number>
export const CreditsDeltaSchema = z.int().transform(branded<CreditsDelta>)
export const CreditsDelta = {
  create: (amount: number): CreditsDelta => typedParse(CreditsDeltaSchema, amount),
}
