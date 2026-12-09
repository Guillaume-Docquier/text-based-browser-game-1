import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"

export type MineBuildingDetails = z.infer<typeof MineBuildingDetailsSchema>
export const MineBuildingDetailsSchema = z.object({
  type: z.literal(BuildingType.MINE),
  details: z.object({}),
})
