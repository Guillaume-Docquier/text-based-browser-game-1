import { z } from "zod"
import { BuildingType, type Building } from "#shared/domain/world/buildings/Building.ts"
import { ShipType } from "#shared/domain/world/ships/Ship.ts"
import { ALLOY_RECIPE } from "./refiningRecipe.ts"

export const ConstructibleTypeSchema = z.enum([BuildingType.TRADE_CENTER, BuildingType.REFINERY, BuildingType.MINE, BuildingType.SHIPYARD])
export type ConstructibleType = z.infer<typeof ConstructibleTypeSchema>

export const BUILDING_ACTIONS = {
  construction: { type: "construction", buildingTypes: ConstructibleTypeSchema.options },
  shipbuilding: { type: "shipbuilding", shipTypes: Object.values(ShipType) },
  refining: { type: "refining", recipe: ALLOY_RECIPE },
} as const

export type BuildingAction =
  | { readonly type: "construction"; readonly buildingTypes: readonly ConstructibleType[] }
  | { readonly type: "shipbuilding"; readonly shipTypes: readonly ShipType[] }
  | typeof BUILDING_ACTIONS.refining
export type BuildingDefinition = {
  readonly actions: readonly BuildingAction[]
  readonly income: number
  readonly extractsMetal: boolean
}
export type BuildingDefinitions = Readonly<Record<BuildingType, BuildingDefinition>>

export const BUILDING_DEFINITIONS: BuildingDefinitions = {
  [BuildingType.COMMAND_CENTER]: { actions: [BUILDING_ACTIONS.construction], income: 0, extractsMetal: false },
  [BuildingType.SHIPYARD]: { actions: [BUILDING_ACTIONS.shipbuilding], income: 0, extractsMetal: false },
  [BuildingType.REFINERY]: { actions: [BUILDING_ACTIONS.refining], income: 0, extractsMetal: false },
  [BuildingType.TRADE_CENTER]: { actions: [], income: 10, extractsMetal: false },
  [BuildingType.MINE]: { actions: [], income: 0, extractsMetal: true },
}

export function grantsAction(
  building: Pick<Building, "type">,
  action: BuildingAction["type"],
  definitions = BUILDING_DEFINITIONS,
): boolean {
  return definitions[building.type].actions.some((granted) => granted.type === action)
}
