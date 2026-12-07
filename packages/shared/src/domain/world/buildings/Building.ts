import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

export type BuildingId = Branded<"BuildingId", string>
export const BuildingIdSchema = z.uuid().transform(branded<BuildingId>)
export const BuildingType = {
  COMMAND_CENTER: "COMMAND_CENTER",
  TRADE_CENTER: "TRADE_CENTER",
  SHIPYARD: "SHIPYARD",
  MINE: "MINE",
  REFINERY: "REFINERY",
} as const
export type BuildingType = (typeof BuildingType)[keyof typeof BuildingType]
export const ConstructibleTypeSchema = z.enum([BuildingType.TRADE_CENTER, BuildingType.REFINERY, BuildingType.MINE, BuildingType.SHIPYARD])
export type ConstructibleType = z.infer<typeof ConstructibleTypeSchema>

export const BuildingSchema = z.object({
  id: BuildingIdSchema,
  type: z.enum(BuildingType),
  planetId: PlanetIdSchema,
  site: z.int().nonnegative(),
})
export type Building = z.infer<typeof BuildingSchema>
