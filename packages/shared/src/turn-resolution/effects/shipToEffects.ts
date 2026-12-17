import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import { MoveShipEffect } from "#shared/turn-resolution/effects/variants/MoveShipEffect.ts"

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
