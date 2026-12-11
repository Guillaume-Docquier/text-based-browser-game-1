import type { Enumify } from "@guillaume-docquier/tools-ts"

export type EffectType = Enumify<typeof EffectType>
export const EffectType = {
  CONSTRUCT_BUILDING: "CONSTRUCT_BUILDING",
  SPEND_CREDITS: "SPEND_CREDITS",
  GRANT_CREDITS: "GRANT_CREDITS",
} as const
