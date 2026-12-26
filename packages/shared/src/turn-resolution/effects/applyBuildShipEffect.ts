import { Assert } from "@guillaume-docquier/tools-ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import type { BuildShipEffect } from "#shared/turn-resolution/effects/variants/BuildShipEffect.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { makeDeterministicId } from "#shared/turn-resolution/ids/makeDeterministicId.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"

export function applyBuildShipEffect(state: WorkingGameState, delta: GameStateDelta, effect: BuildShipEffect): void {
  const shipyard = state.buildings.get(effect.shipyardId)
  Assert.isDefined(shipyard)
  const planet = state.planets.get(shipyard.planetId)
  Assert.isDefined(planet)

  const ship = {
    id: ShipId.create(makeDeterministicId(`ship-${effect.sourceRef}`)),
    ownerPlayerId: effect.playerId,
    type: effect.shipType,
    x: planet.x,
    y: planet.y,
    navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
  }
  state.ships.set(ship.id, ship)
  delta.newShips.push(ship)
}
