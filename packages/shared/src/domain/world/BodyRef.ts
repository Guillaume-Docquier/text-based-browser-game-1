import { z } from "zod"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { StarIdSchema } from "#shared/domain/world/stars/StarId.ts"

export type BodyRef = z.infer<typeof BodyRefSchema>
export const BodyRefSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("STAR"), starId: StarIdSchema }),
  z.strictObject({ type: z.literal("PLANET"), planetId: PlanetIdSchema }),
])
