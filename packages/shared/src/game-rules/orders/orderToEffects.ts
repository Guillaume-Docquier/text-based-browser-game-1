import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingIdSchema } from "#shared/domain/world/buildings/BuildingId.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"
import type { Effect } from "#shared/game-rules/effects/Effect.ts"
import { ConstructBuildingEffect } from "#shared/game-rules/effects/variants/ConstructBuildingEffect.ts"
import { SpendCreditsEffect } from "#shared/game-rules/effects/variants/SpendCreditsEffect.ts"

export function orderToEffects(order: Order): Effect[] {
  if (order.type !== OrderType.BUILD_STRUCTURE) {
    return []
  }
  return [
    ConstructBuildingEffect.create({
      id: typedParse(BuildingIdSchema, order.id),
      planetId: order.planetId,
      area: order.area,
      type: order.buildingType,
    }),
    SpendCreditsEffect.create({ playerId: order.playerId, credits: BuildingTraits[order.buildingType].baseCost }),
  ]
}
