import type { Enumify } from "@guillaume-docquier/tools-ts"

export type AbilityType = Enumify<typeof AbilityType>
export const AbilityType = {
  MOVE: "MOVE",
  CLAIM_PLANET: "CLAIM_PLANET",
} as const
