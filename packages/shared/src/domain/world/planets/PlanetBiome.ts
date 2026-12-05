import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type PlanetBiome = Enumify<typeof PlanetBiome>
export const PlanetBiome = {
  GAS: "GAS",
  OCEANIC: "OCEANIC",
  METALLIC: "METALLIC",
  FROZEN: "FROZEN",
  VOLCANIC: "VOLCANIC",
} as const

export const PlanetBiomeSchema = z.enum(PlanetBiome) satisfies z.ZodType<PlanetBiome>
