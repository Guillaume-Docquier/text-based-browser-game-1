import type { Enumify } from "@guillaume-docquier/tools-ts"

export type NavigationStateType = Enumify<typeof NavigationStateType>
export const NavigationStateType = {
  STATIONED: "STATIONED",
  IN_TRANSIT: "IN_TRANSIT",
} as const
