import type { Enumify } from "@guillaume-docquier/tools-ts"

export type EffectType = Enumify<typeof EffectType>
export const EffectType = {
  BUILD_SHIP: "BUILD_SHIP",
  MOVE_SHIP: "MOVE_SHIP",
  REMOVE_SHIP: "REMOVE_SHIP",
  SET_PLANET_OWNER: "SET_PLANET_OWNER",
  SPEND_CREDITS: "SPEND_CREDITS",
  GRANT_CREDITS: "GRANT_CREDITS",
  BUILD_STRUCTURE: "BUILD_STRUCTURE",
} as const
