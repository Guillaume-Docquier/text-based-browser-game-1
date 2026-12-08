import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { makeBuilding } from "#shared/domain/world/buildings/makeBuilding.ts"

export type ShipyardBuilding = z.infer<typeof ShipyardBuildingSchema>
export const ShipyardBuildingSchema = makeBuilding({
  type: BuildingType.SHIPYARD,
  payload: z.object({}),
})
