import type { Enumify } from "@guillaume-docquier/tools-ts"

export type EffectType = Enumify<typeof EffectType>
export const EffectType = {
  GRANT_CREDITS: "GRANT_CREDITS",
  SPEND_CREDITS: "SPEND_CREDITS",
  CONSTRUCT_BUILDING: "CONSTRUCT_BUILDING",
} as const
