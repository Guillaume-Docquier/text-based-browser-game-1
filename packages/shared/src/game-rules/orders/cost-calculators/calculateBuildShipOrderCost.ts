import type { BuildShipOrderDetails } from "#shared/domain/orders/details/BuildShipOrderDetails.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"

export function calculateBuildShipOrderCost(order: BuildShipOrderDetails): Credits {
  return ShipTraits[order.shipType].cost
}
