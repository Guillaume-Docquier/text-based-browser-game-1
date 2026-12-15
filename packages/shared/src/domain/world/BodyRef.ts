import { z } from "zod"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { StarIdSchema } from "#shared/domain/world/stars/StarId.ts"

type StarRef = z.infer<typeof StarRefSchema>
const StarRefSchema = z.strictObject({ type: z.literal(BodyRefType.STAR), starId: StarIdSchema })

type PlanetRef = z.infer<typeof PlanetRefSchema>
const PlanetRefSchema = z.strictObject({ type: z.literal(BodyRefType.PLANET), planetId: PlanetIdSchema })

export type BodyRef = z.infer<typeof BodyRefSchema>
export const BodyRefSchema = z.discriminatedUnion("type", [StarRefSchema, PlanetRefSchema])
export const BodyRef = {
  star: ({ starId }: Omit<StarRef, "type">): StarRef => ({ type: BodyRefType.STAR, starId }),
  planet: ({ planetId }: Omit<PlanetRef, "type">): PlanetRef => ({ type: BodyRefType.PLANET, planetId }),
}
