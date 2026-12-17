import type { BuildStructureOrderDetails } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"

export function calculateBuildStructureOrderCost(order: BuildStructureOrderDetails): Credits {
  return BuildingTraits[order.buildingType].cost
}
