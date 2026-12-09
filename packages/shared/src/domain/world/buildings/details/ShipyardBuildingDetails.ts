import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"

export type ShipyardBuildingDetails = z.infer<typeof ShipyardBuildingDetailsSchema>
export const ShipyardBuildingDetailsSchema = z.object({
  type: z.literal(BuildingType.SHIPYARD),
  details: z.object({}),
})
