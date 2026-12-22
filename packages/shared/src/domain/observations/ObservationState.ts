import type { Enumify } from "@guillaume-docquier/tools-ts"

export type ObservationState = Enumify<typeof ObservationState>
export const ObservationState = {
  UNKNOWN: "UNKNOWN",
  VISIBLE: "VISIBLE",
  EXPLORED: "EXPLORED",
} as const
