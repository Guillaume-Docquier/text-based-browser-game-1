import { Assert, NotImplementedError } from "@guillaume-docquier/tools-ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { BuildShipEffect } from "#shared/turn-resolution/effects/variants/BuildShipEffect.ts"
import { BuildStructureEffect } from "#shared/turn-resolution/effects/variants/BuildStructureEffect.ts"
import { MoveShipEffect } from "#shared/turn-resolution/effects/variants/MoveShipEffect.ts"
import { SpendCreditsEffect } from "#shared/turn-resolution/effects/variants/SpendCreditsEffect.ts"

// CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
export function orderToEffects(order: Order, ships: ReadonlyMap<ShipId, Ship>): Effect[] {
  switch (order.type) {
    case OrderType.BUILD_SHIP:
      return [
        SpendCreditsEffect.create({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }),
        BuildShipEffect.create({ ...order, sourceRef: order.id }),
      ]
    case OrderType.BUILD_STRUCTURE:
      return [
        SpendCreditsEffect.create({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }),
        BuildStructureEffect.create({ ...order, sourceRef: order.id }),
      ]
    case OrderType.MOVE_SHIP: {
      const ship = ships.get(order.shipId)
      Assert.isDefined(ship)
      return [
        SpendCreditsEffect.create({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }),
        MoveShipEffect.create({ ...order, sourceRef: order.id, speed: ShipRules.shipSpeed(ship) }),
      ]
    }
    case OrderType.CLAIM_PLANET:
    case OrderType.LOAD_CARGO:
    case OrderType.UNLOAD_CARGO:
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      throw new NotImplementedError({ trackedBy: "https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/723" })
  }
}
