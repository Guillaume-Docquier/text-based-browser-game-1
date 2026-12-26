import type { Enumify } from "@guillaume-docquier/tools-ts"

export type PassiveType = Enumify<typeof PassiveType>
export const PassiveType = {
  EXTRACTION: "EXTRACTION",
  INCOME: "INCOME",
} as const
