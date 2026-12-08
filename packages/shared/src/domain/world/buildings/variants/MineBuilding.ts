import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { makeBuilding } from "#shared/domain/world/buildings/makeBuilding.ts"

export type MineBuilding = z.infer<typeof MineBuildingSchema>
export const MineBuildingSchema = makeBuilding({
  type: BuildingType.MINE,
  payload: z.object({}),
})
