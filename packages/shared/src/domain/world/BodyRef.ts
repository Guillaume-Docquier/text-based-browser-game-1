import { z } from "zod"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { StarIdSchema } from "#shared/domain/world/stars/StarId.ts"

type StarRef = z.infer<typeof StarRefSchema>
const StarRefSchema = z.strictObject({ type: z.literal(BodyRefType.STAR), starId: StarIdSchema })

export type PlanetRef = z.infer<typeof PlanetRefSchema>
const PlanetRefSchema = z.strictObject({ type: z.literal(BodyRefType.PLANET), planetId: PlanetIdSchema })

export type BodyRef = z.infer<typeof BodyRefSchema>
export const BodyRefSchema = z.discriminatedUnion("type", [StarRefSchema, PlanetRefSchema])
export const BodyRef = {
  isPlanet: (bodyRef: BodyRef): bodyRef is PlanetRef => bodyRef.type === BodyRefType.PLANET,
  id: (body: BodyRef): StarRef["starId"] | PlanetRef["planetId"] => (body.type === BodyRefType.STAR ? body.starId : body.planetId),
  star: ({ starId }: Omit<StarRef, "type">): StarRef => ({ type: BodyRefType.STAR, starId }),
  planet: ({ planetId }: Omit<PlanetRef, "type">): PlanetRef => ({ type: BodyRefType.PLANET, planetId }),
}
