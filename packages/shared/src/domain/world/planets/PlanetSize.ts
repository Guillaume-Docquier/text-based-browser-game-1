import { type Enumify, Range } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type PlanetSize = Enumify<typeof PlanetSize>
export const PlanetSize = {
  SMALL: "SMALL",
  MEDIUM: "MEDIUM",
  LARGE: "LARGE",
} as const

export const PlanetSizeSchema = z.enum(PlanetSize) satisfies z.ZodType<PlanetSize>

export const AREA_RANGES = {
  [PlanetSize.SMALL]: Range.integer({ min: 2, max: 6 }),
  [PlanetSize.MEDIUM]: Range.integer({ min: 7, max: 12 }),
  [PlanetSize.LARGE]: Range.integer({ min: 13, max: 19 }),
}
