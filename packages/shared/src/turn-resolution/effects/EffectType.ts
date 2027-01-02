import type { Enumify } from "@guillaume-docquier/tools-ts"

export type EffectType = Enumify<typeof EffectType>
export const EffectType = {
  BUILD_SHIP: "BUILD_SHIP",
  EXTRACT_METAL: "EXTRACT_METAL",
  TRANSFER_RESOURCE: "TRANSFER_RESOURCE",
  MOVE_SHIP: "MOVE_SHIP",
  REMOVE_SHIP: "REMOVE_SHIP",
  SET_PLANET_OWNER: "SET_PLANET_OWNER",
  CREDIT_TRANSACTION: "CREDIT_TRANSACTION",
  BUILD_STRUCTURE: "BUILD_STRUCTURE",
} as const
