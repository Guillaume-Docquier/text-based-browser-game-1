import { branded, type Branded, type Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { AreaNumberSchema } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

export type BuildingType = Enumify<typeof BuildingType>
export const BuildingType = {
  COMMAND_CENTER: "COMMAND_CENTER",
} as const
export const BuildingTypeSchema = z.enum(BuildingType)

type BuildingId = Branded<"BuildingId", string>

export type Building = z.infer<typeof BuildingSchema>
export const BuildingSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(BuildingType.COMMAND_CENTER),
    id: z.string().transform(branded<BuildingId>),
    planetId: PlanetIdSchema,
    area: AreaNumberSchema,
  }),
])
