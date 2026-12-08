import { z } from "zod"
import { CommandCenterBuildingSchema } from "#shared/domain/world/buildings/variants/CommandCenterBuilding.ts"
import { MineBuildingSchema } from "#shared/domain/world/buildings/variants/MineBuilding.ts"
import { RefineryBuildingSchema } from "#shared/domain/world/buildings/variants/RefineryBuilding.ts"
import { ShipyardBuildingSchema } from "#shared/domain/world/buildings/variants/ShipyardBuilding.ts"
import { TradeCenterBuildingSchema } from "#shared/domain/world/buildings/variants/TradeCenterBuilding.ts"

export type Building = z.infer<typeof BuildingSchema>
export const BuildingSchema = z.discriminatedUnion("type", [
  CommandCenterBuildingSchema,
  TradeCenterBuildingSchema,
  ShipyardBuildingSchema,
  MineBuildingSchema,
  RefineryBuildingSchema,
])
