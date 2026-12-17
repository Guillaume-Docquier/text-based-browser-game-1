import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { MoveShipEffect } from "#shared/game-rules/effects/variants/MoveShipEffect.ts"
import { ShipRules } from "./ShipRules.ts"

export function shipToEffects(ship: Ship): MoveShipEffect[] {
  if (ship.navigation.type === NavigationStateType.STATIONED) {
    return []
  }

  return [
    MoveShipEffect.create({
      sourceRef: ship.id,
      shipId: ship.id,
      destination: ship.navigation.destination,
      speed: ShipRules.shipSpeed(ship),
    }),
  ]
}
