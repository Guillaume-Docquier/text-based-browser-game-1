import { NotImplementedError } from "@guillaume-docquier/tools-ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Effect } from "#shared/game-rules/effects/Effect.ts"
import { BuildStructureEffect } from "#shared/game-rules/effects/variants/BuildStructureEffect.ts"
import { SpendCreditsEffect } from "#shared/game-rules/effects/variants/SpendCreditsEffect.ts"
import { departureEffect, type NavigationContext } from "../ships/shipToEffects.ts"

// CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
export function orderToEffects(order: Order, context: NavigationContext): Effect[] {
  switch (order.type) {
    case OrderType.BUILD_STRUCTURE:
      return [
        SpendCreditsEffect.create({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }),
        BuildStructureEffect.create({ ...order, sourceRef: order.id }),
      ]
    case OrderType.MOVE_SHIP:
      return [
        SpendCreditsEffect.create({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }),
        departureEffect(order, context),
      ]
    case OrderType.CLAIM_PLANET:
    case OrderType.BUILD_SHIP:
    case OrderType.LOAD_CARGO:
    case OrderType.UNLOAD_CARGO:
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      throw new NotImplementedError({ trackedBy: "https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/723" })
  }
}
