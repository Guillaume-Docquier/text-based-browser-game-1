import type { Enumify } from "@guillaume-docquier/tools-ts"

export type InventoryRefType = Enumify<typeof InventoryRefType>
export const InventoryRefType = {
  PLANET: "PLANET",
  SHIP: "SHIP",
} as const
