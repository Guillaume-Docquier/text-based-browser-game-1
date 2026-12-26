import type { Enumify } from "@guillaume-docquier/tools-ts"

export type PassiveType = Enumify<typeof PassiveType>
export const PassiveType = {
  METAL_EXTRACTION: "METAL_EXTRACTION",
  INCOME: "INCOME",
} as const
