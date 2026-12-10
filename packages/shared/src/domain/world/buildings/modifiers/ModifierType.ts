import type { Enumify } from "@guillaume-docquier/tools-ts"

export type ModifierType = Enumify<typeof ModifierType>
export const ModifierType = {
  CONSTRUCTION_CAPACITY: "CONSTRUCTION_CAPACITY",
} as const
