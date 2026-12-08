import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { BuildingType } from "#shared/domain/world/buildings/Building.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ConstructibleTypeSchema } from "./buildingDefinitions.ts"

export const TRADE_CENTER_COST = 30
export const CONSTRUCTION_COST = {
  [BuildingType.TRADE_CENTER]: TRADE_CENTER_COST,
  [BuildingType.SHIPYARD]: 40,
  [BuildingType.MINE]: 15,
  [BuildingType.REFINERY]: 25,
} as const
export type ConstructionOrderId = Branded<"ConstructionOrderId", string>
export const ConstructionOrderIdSchema = z.uuid().transform(branded<ConstructionOrderId>)
export const ConstructionOrderSchema = z.object({
  id: ConstructionOrderIdSchema,
  planetId: PlanetIdSchema,
  site: z.int().nonnegative(),
  type: ConstructibleTypeSchema,
  cost: z.number().nonnegative(),
})
export type ConstructionOrder = z.infer<typeof ConstructionOrderSchema>
