import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type BodyPreset = Enumify<typeof BodyPreset>
export const BodyPreset = {
  NONE: "NONE",
  HOME: "HOME",
  SOL: "SOL",
  MERCURY: "MERCURY",
  VENUS: "VENUS",
  EARTH: "EARTH",
  MARS: "MARS",
  JUPITER: "JUPITER",
  SATURN: "SATURN",
  URANUS: "URANUS",
  NEPTUNE: "NEPTUNE",
} as const

export const BodyPresetSchema = z.enum(BodyPreset) satisfies z.ZodType<BodyPreset>
