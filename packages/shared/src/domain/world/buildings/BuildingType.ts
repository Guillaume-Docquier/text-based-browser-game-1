import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type BuildingType = Enumify<typeof BuildingType>
export const BuildingType = {
  COMMAND_CENTER: "COMMAND_CENTER",
} as const
export const BuildingTypeSchema = z.enum(BuildingType)
