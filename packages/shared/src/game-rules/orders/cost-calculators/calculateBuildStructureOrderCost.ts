import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"

export function calculateBuildStructureOrderCost(order: DraftOrderOfType<typeof OrderType.BUILD_STRUCTURE>): Credits {
  return BuildingTraits[order.buildingType].cost
}
