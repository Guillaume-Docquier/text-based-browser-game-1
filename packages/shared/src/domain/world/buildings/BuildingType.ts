import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type BuildingType = Enumify<typeof BuildingType>
export const BuildingType = {
  COMMAND_CENTER: "COMMAND_CENTER",
  TRADE_CENTER: "TRADE_CENTER",
  SHIPYARD: "SHIPYARD",
  MINE: "MINE",
  REFINERY: "REFINERY",
} as const
export const BuildingTypeSchema = z.enum(BuildingType)
