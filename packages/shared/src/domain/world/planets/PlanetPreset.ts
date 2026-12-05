import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type PlanetPreset = Enumify<typeof PlanetPreset>
export const PlanetPreset = {
  NONE: "NONE",
  HOME: "HOME",
  MERCURY: "MERCURY",
  VENUS: "VENUS",
  EARTH: "EARTH",
  MARS: "MARS",
  JUPITER: "JUPITER",
  SATURN: "SATURN",
  URANUS: "URANUS",
  NEPTUNE: "NEPTUNE",
} as const

export const PlanetPresetSchema = z.enum(PlanetPreset) satisfies z.ZodType<PlanetPreset>
