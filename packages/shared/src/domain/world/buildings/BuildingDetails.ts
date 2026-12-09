import { z } from "zod"
import { CommandCenterBuildingDetailsSchema } from "#shared/domain/world/buildings/details/CommandCenterBuildingDetails.ts"
import { MineBuildingDetailsSchema } from "#shared/domain/world/buildings/details/MineBuildingDetails.ts"
import { RefineryBuildingDetailsSchema } from "#shared/domain/world/buildings/details/RefineryBuildingDetails.ts"
import { ShipyardBuildingDetailsSchema } from "#shared/domain/world/buildings/details/ShipyardBuildingDetails.ts"
import { TradeCenterBuildingDetailsSchema } from "#shared/domain/world/buildings/details/TradeCenterBuildingDetails.ts"

export type BuildingDetails = z.infer<typeof BuildingDetailsSchema>
export const BuildingDetailsSchema = z.discriminatedUnion("type", [
  CommandCenterBuildingDetailsSchema,
  TradeCenterBuildingDetailsSchema,
  ShipyardBuildingDetailsSchema,
  MineBuildingDetailsSchema,
  RefineryBuildingDetailsSchema,
])
