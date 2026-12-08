import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { makeBuilding } from "#shared/domain/world/buildings/makeBuilding.ts"

export type TradeCenterBuilding = z.infer<typeof TradeCenterBuildingSchema>
export const TradeCenterBuildingSchema = makeBuilding({
  type: BuildingType.TRADE_CENTER,
  payload: z.object({}),
})
