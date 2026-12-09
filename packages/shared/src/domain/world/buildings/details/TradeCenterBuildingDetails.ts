import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"

export type TradeCenterBuildingDetails = z.infer<typeof TradeCenterBuildingDetailsSchema>
export const TradeCenterBuildingDetailsSchema = z.object({
  type: z.literal(BuildingType.TRADE_CENTER),
  details: z.object({}),
})
