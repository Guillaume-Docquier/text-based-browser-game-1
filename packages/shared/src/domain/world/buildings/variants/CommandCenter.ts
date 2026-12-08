import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { makeBuilding } from "#shared/domain/world/buildings/makeBuilding.ts"

export type CommandCenter = z.infer<typeof CommandCenterSchema>
export const CommandCenterSchema = makeBuilding({
  type: BuildingType.COMMAND_CENTER,
  payload: z.object({}),
})
