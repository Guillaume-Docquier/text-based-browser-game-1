import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"

export type RefineryBuildingDetails = z.infer<typeof RefineryBuildingDetailsSchema>
export const RefineryBuildingDetailsSchema = z.object({
  type: z.literal(BuildingType.REFINERY),
  details: z.object({}),
})
