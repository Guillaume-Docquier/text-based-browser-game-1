import type { Enumify } from "@guillaume-docquier/tools-ts"

export type AbilityType = Enumify<typeof AbilityType>
export const AbilityType = {
  MOVE: "MOVE",
} as const
