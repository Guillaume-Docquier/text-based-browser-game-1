import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { makeBuilding } from "#shared/domain/world/buildings/makeBuilding.ts"

export type CommandCenterBuilding = z.infer<typeof CommandCenterBuildingSchema>
export const CommandCenterBuildingSchema = makeBuilding({
  type: BuildingType.COMMAND_CENTER,
  payload: z.object({}),
})
