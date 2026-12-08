import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { makeBuilding } from "#shared/domain/world/buildings/makeBuilding.ts"

export type RefineryBuilding = z.infer<typeof RefineryBuildingSchema>
export const RefineryBuildingSchema = makeBuilding({
  type: BuildingType.REFINERY,
  payload: z.object({}),
})
