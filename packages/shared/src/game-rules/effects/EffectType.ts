import type { Enumify } from "@guillaume-docquier/tools-ts"

export type EffectType = Enumify<typeof EffectType>
export const EffectType = {
  GRANT_CREDITS: "GRANT_CREDITS",
} as const
