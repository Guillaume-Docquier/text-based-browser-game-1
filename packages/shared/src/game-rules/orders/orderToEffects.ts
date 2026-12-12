import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"
import type { Effect } from "#shared/game-rules/effects/Effect.ts"
import { EffectType } from "#shared/game-rules/effects/EffectType.ts"

export function orderToEffects(order: Order): Effect[] {
  if (order.type !== OrderType.BUILD_STRUCTURE) {
    return []
  }
  const { buildingType, playerId, planetId, area } = order
  const traits = BuildingTraits[buildingType]
  if (!traits.buildableByOrder) {
    return []
  }
  return [
    { type: EffectType.SPEND_CREDITS, playerId, credits: traits.baseCost },
    { type: EffectType.CONSTRUCT_BUILDING, building: { type: buildingType, planetId, area } },
  ]
}
