import { NotImplementedError } from "@guillaume-docquier/tools-ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"
import type { Effect } from "#shared/game-rules/effects/Effect.ts"
import { BuildStructureEffect } from "#shared/game-rules/effects/variants/BuildStructureEffect.ts"
import { SpendCreditsEffect } from "#shared/game-rules/effects/variants/SpendCreditsEffect.ts"

export function orderToEffects(order: Order): Effect[] {
  switch (order.type) {
    case OrderType.BUILD_STRUCTURE:
      return [
        SpendCreditsEffect.create({ sourceRef: order.id, playerId: order.playerId, credits: BuildingTraits[order.buildingType].cost }),
        BuildStructureEffect.create({ ...order, sourceRef: order.id }),
      ]
    case OrderType.CLAIM_PLANET:
    case OrderType.BUILD_SHIP:
    case OrderType.MOVE_SHIP:
    case OrderType.LOAD_CARGO:
    case OrderType.UNLOAD_CARGO:
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      throw new NotImplementedError({ trackedBy: "https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/723" })
  }
}
