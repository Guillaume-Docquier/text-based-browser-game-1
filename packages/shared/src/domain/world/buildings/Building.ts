import { branded, type Branded, type Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

export type BuildingType = Enumify<typeof BuildingType>
export const BuildingType = {
  COMMAND_CENTER: "COMMAND_CENTER",
} as const

type BuildingId = Branded<"BuildingId", string>
type SurfaceArea = Branded<"SurfaceArea", number>

export type Building = z.infer<typeof BuildingSchema>
export const BuildingSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(BuildingType.COMMAND_CENTER),
    id: z.string().transform(branded<BuildingId>),
    planetId: PlanetIdSchema,
    area: z
      .int()
      .positive()
      .transform(branded<SurfaceArea>),
  }),
])
