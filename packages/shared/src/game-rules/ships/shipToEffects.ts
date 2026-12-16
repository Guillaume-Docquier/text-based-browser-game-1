import { Assert, type XY } from "@guillaume-docquier/tools-ts"
import type { OrderOfType } from "#shared/domain/orders/Order.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { NavigationState, type InTransit } from "#shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { EffectType } from "../effects/EffectType.ts"
import type { MoveShipEffect } from "../effects/variants/MoveShipEffect.ts"
import { ShipRules } from "./ShipRules.ts"

type Bodies = ReadonlyMap<string, XY>
export type NavigationContext = { ships: ReadonlyMap<ShipId, Ship>; bodies: Bodies }

export function departureEffect(order: OrderOfType<typeof OrderType.MOVE_SHIP>, { ships, bodies }: NavigationContext): MoveShipEffect {
  const ship = ships.get(order.shipId)
  Assert.isDefined(ship)
  Assert.isTrue(ship.navigation.type === NavigationStateType.STATIONED)
  const trip = NavigationState.inTransit({
    origin: ship.navigation.at,
    destination: order.destination,
    speed: ShipRules.shipSpeed(ship),
    turnsTraveled: 0,
  })
  return { type: EffectType.MOVE_SHIP, sourceRef: order.id, ship: advance(ship, trip, bodies) }
}

export function shipToEffects(ship: Ship, bodies: Bodies): MoveShipEffect[] {
  if (ship.navigation.type === NavigationStateType.STATIONED) {
    return []
  }
  return [{ type: EffectType.MOVE_SHIP, sourceRef: ship.id, ship: advance(ship, ship.navigation, bodies) }]
}

function advance(ship: Ship, trip: InTransit, bodies: Bodies): Ship {
  const origin = bodies.get(BodyRef.id(trip.origin))
  const destination = bodies.get(BodyRef.id(trip.destination))
  Assert.isDefined(origin)
  Assert.isDefined(destination)

  // INTENT: Measure progress from the origin to avoid an extra turn from accumulated coordinate rounding.
  const turnsTraveled = trip.turnsTraveled + 1
  const dx = destination.x - origin.x
  const dy = destination.y - origin.y
  const distance = Math.hypot(dx, dy)
  if (turnsTraveled >= ShipRules.tripTurns({ distance, speed: trip.speed })) {
    return { ...ship, x: destination.x, y: destination.y, navigation: NavigationState.stationed({ at: trip.destination }) }
  }
  const fraction = (turnsTraveled * trip.speed) / distance
  return {
    ...ship,
    x: origin.x + dx * fraction,
    y: origin.y + dy * fraction,
    navigation: { ...trip, turnsTraveled },
  }
}
