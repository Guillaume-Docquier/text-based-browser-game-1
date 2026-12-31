import { Assert, type XY } from "@guillaume-docquier/tools-ts"
import type { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import { inventoryContents } from "#shared/game-rules/resources/InventoryRules.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import type { MoveShipEffect } from "#shared/turn-resolution/effects/variants/MoveShipEffect.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { ShipDelta } from "#shared/turn-resolution/game-state-deltas/ShipDelta.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"

export function applyMoveShipEffect(state: WorkingGameState, delta: GameStateDelta, effect: MoveShipEffect): void {
  const ship = state.ships.get(effect.shipId)
  Assert.isDefined(ship)
  const { navigation } = ship
  const departing = navigation.type === NavigationStateType.STATIONED
  const origin = departing ? navigation.at : navigation.origin
  const from = getPosition(state, origin)
  const destination = { ...effect.destination }
  const to = getPosition(state, destination)
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy)
  const speed = departing
    ? ShipRules.shipSpeed(ship, inventoryContents(InventoryRef.ship({ shipId: ship.id }), state.inventory.values()))
    : navigation.departureSpeed
  const turnsRequired = departing ? ShipRules.tripTurns({ distance, speed }) : navigation.turnsRequired
  const turnsTraveled = departing ? 1 : navigation.turnsTraveled + 1

  const shipDelta = delta.ships.getOrInsertComputed(effect.shipId, ShipDelta.create)
  if (turnsTraveled >= turnsRequired) {
    shipDelta.x = to.x
    shipDelta.y = to.y
    shipDelta.navigation = NavigationState.stationed({ at: destination })
  } else {
    // INTENT: Measure progress from the origin to avoid accumulating coordinate rounding errors across turns.
    const fraction = (turnsTraveled * speed) / distance
    shipDelta.x = from.x + dx * fraction
    shipDelta.y = from.y + dy * fraction
    shipDelta.navigation = NavigationState.inTransit({ departureSpeed: speed, origin, destination, turnsTraveled, turnsRequired })
  }
  Object.assign(ship, shipDelta)
}

function getPosition(state: WorkingGameState, ref: BodyRef): XY {
  const body = ref.type === BodyRefType.STAR ? state.stars.get(ref.starId) : state.planets.get(ref.planetId)
  Assert.isDefined(body)
  return body
}
