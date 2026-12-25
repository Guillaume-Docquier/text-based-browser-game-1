import { z } from "zod"
import { PlanetViewSchema } from "./PlanetView.ts"
import { StarViewSchema } from "./StarView.ts"

const StarSystemViewSchema = z.object({
  star: StarViewSchema,
  planets: z.array(PlanetViewSchema),
})

export type GalaxyView = z.infer<typeof GalaxyViewSchema>
export const GalaxyViewSchema = z.object({
  systems: z.array(StarSystemViewSchema),
})
