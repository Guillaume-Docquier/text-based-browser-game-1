import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"

export function calculateBuildShipOrderCost(order: DraftOrderOfType<typeof OrderType.BUILD_SHIP>): Credits {
  return ShipTraits[order.shipType].cost
}
