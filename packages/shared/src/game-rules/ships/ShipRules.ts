import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { PlanetRef } from "#shared/domain/world/BodyRef.ts"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import { AbilityType } from "#shared/domain/world/ships/abilities/AbilityType.ts"
import type { Stationed } from "#shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"
import { ResourceTraits } from "../resources/ResourceTraits.ts"

export const ShipRules = {
  COST_PER_DISTANCE: Credits.create(5),
  isStationed: (ship: Ship): ship is Ship & { navigation: Stationed } => ship.navigation.type === NavigationStateType.STATIONED,
  canDepart: (ship: Ship): ship is Ship & { navigation: Stationed } =>
    ShipRules.isStationed(ship) && ShipRules.hasAbility(ship, AbilityType.MOVE),
  canClaimPlanet: (ship: Ship): ship is Ship & { navigation: Stationed & { at: PlanetRef } } =>
    ShipRules.isStationed(ship) && ship.navigation.at.type === BodyRefType.PLANET && ShipRules.hasAbility(ship, AbilityType.CLAIM_PLANET),
  hasAbility: (ship: Ship, abilityType: AbilityType): boolean =>
    ShipTraits[ship.type].abilities.some((ability) => ability.type === abilityType),
  hasOrder: (shipId: ShipId, committedOrders: readonly Order[]): boolean =>
    committedOrders.some((order) => isShipOrderForShip(order, shipId)),
  scanRange: (viewerId: PlayerId, ship: Pick<Ship, "ownerPlayerId" | "type">): number =>
    viewerId === ship.ownerPlayerId ? ShipTraits[ship.type].scanRange : 0,
  totalMass: (ship: Pick<Ship, "type">, cargo: readonly Resource[]): number =>
    cargo.reduce((mass, item) => mass + ResourceTraits[item.type].mass, ShipTraits[ship.type].dryMass),
  shipSpeed: (ship: Pick<Ship, "type">, cargo: readonly Resource[]): number => {
    const shipTraits = ShipTraits[ship.type]
    return 0.5 * Math.sqrt(shipTraits.thrust / ShipRules.totalMass(ship, cargo))
  },
  tripTurns: ({ distance, speed }: { distance: number; speed: number }): number => {
    return Math.ceil(distance / speed)
  },
}

// CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
function isShipOrderForShip(order: Order, shipId: ShipId): boolean {
  switch (order.type) {
    case OrderType.MOVE_SHIP:
    case OrderType.CLAIM_PLANET:
      return order.shipId === shipId
    case OrderType.TRANSFER_CARGO:
    case OrderType.BUILD_STRUCTURE:
    case OrderType.BUILD_SHIP:
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      return false
  }
}
