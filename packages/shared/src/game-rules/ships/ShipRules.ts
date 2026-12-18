import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import type { PlanetRef } from "#shared/domain/world/BodyRef.ts"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"
import { AbilityType } from "#shared/domain/world/ships/abilities/AbilityType.ts"
import type { Stationed } from "#shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"

function isStationed(ship: Ship): ship is Ship & { navigation: Stationed } {
  return ship.navigation.type === NavigationStateType.STATIONED
}

export const ShipRules = {
  COST_PER_DISTANCE: Credits.create(5),
  isStationed,
  canDepart: (ship: Ship): ship is Ship & { navigation: Stationed } =>
    isStationed(ship) && ShipTraits[ship.type].abilities.some((ability) => ability.type === AbilityType.MOVE),
  canClaimPlanet: (ship: Ship): ship is Ship & { navigation: Stationed & { at: PlanetRef } } =>
    isStationed(ship) &&
    ship.navigation.at.type === BodyRefType.PLANET &&
    ShipTraits[ship.type].abilities.some((ability) => ability.type === AbilityType.CLAIM_PLANET),
  hasAction: (shipId: ShipId, committedOrders: readonly Order[]): boolean => committedOrders.some((order) => isShipAction(order, shipId)),
  shipSpeed: (ship: Ship): number => {
    const shipTraits = ShipTraits[ship.type]
    return 0.5 * Math.sqrt(shipTraits.thrust / shipTraits.mass)
  },
  tripTurns: ({ distance, speed }: { distance: number; speed: number }): number => {
    return Math.ceil(distance / speed)
  },
}

// CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
function isShipAction(order: Order, shipId: ShipId): boolean {
  switch (order.type) {
    case OrderType.MOVE_SHIP:
    case OrderType.CLAIM_PLANET:
    case OrderType.LOAD_CARGO:
    case OrderType.UNLOAD_CARGO:
      return order.shipId === shipId
    case OrderType.BUILD_STRUCTURE:
    case OrderType.BUILD_SHIP:
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      return false
  }
}
