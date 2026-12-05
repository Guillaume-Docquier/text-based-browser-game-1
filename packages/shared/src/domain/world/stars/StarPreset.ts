import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type StarPreset = Enumify<typeof StarPreset>
export const StarPreset = {
  NONE: "NONE",
  SOL: "SOL",
} as const

export const StarPresetSchema = z.enum(StarPreset) satisfies z.ZodType<StarPreset>
