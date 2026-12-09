import type { Enumify } from "@guillaume-docquier/tools-ts"

export type OrderType = Enumify<typeof OrderType>
export const OrderType = {
  BUILD_STRUCTURE: "BUILD_STRUCTURE",
  BUILD_SHIP: "BUILD_SHIP",
  MOVE_SHIP: "MOVE_SHIP",
  LOAD_CARGO: "LOAD_CARGO",
  UNLOAD_CARGO: "UNLOAD_CARGO",
  DONATE_RESOURCE: "DONATE_RESOURCE",
  CLAIM_PLANET: "CLAIM_PLANET",
  REFINE_RESOURCES: "REFINE_RESOURCES",
} as const
