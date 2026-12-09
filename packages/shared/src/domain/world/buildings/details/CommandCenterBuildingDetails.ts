import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"

export type CommandCenterBuildingDetails = z.infer<typeof CommandCenterBuildingDetailsSchema>
export const CommandCenterBuildingDetailsSchema = z.object({
  type: z.literal(BuildingType.COMMAND_CENTER),
  details: z.object({}),
})
