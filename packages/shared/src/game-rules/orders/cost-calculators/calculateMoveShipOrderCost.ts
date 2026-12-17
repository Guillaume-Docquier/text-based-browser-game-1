import type { XY } from "@guillaume-docquier/tools-ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"

export function calculateMoveShipOrderCost(ship: Ship, destination: XY): Credits {
  const distance = Math.hypot(destination.x - ship.x, destination.y - ship.y)
  return CreditRules.cost(ShipRules.COST_PER_DISTANCE * distance)
}
