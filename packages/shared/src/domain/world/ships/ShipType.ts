import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type ShipType = Enumify<typeof ShipType>
export const ShipType = {
  TRANSPORT: "TRANSPORT",
  SCOUT: "SCOUT",
  COLONY: "COLONY",
} as const
export const ShipTypeSchema = z.enum(ShipType)
