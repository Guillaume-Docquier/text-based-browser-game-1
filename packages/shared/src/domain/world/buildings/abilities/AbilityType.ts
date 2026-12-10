import type { Enumify } from "@guillaume-docquier/tools-ts"

export type AbilityType = Enumify<typeof AbilityType>
export const AbilityType = {
  BUILD_SHIP: "BUILD_SHIP",
} as const
