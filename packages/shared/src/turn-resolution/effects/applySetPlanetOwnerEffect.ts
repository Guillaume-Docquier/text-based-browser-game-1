import { Assert } from "@guillaume-docquier/tools-ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { PlanetDelta } from "#shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"
import type { SetPlanetOwnerEffect } from "./variants/SetPlanetOwnerEffect.ts"

export function applySetPlanetOwnerEffect(state: WorkingGameState, delta: GameStateDelta, effect: SetPlanetOwnerEffect): void {
  const planet = state.planets.get(effect.planetId)
  Assert.isDefined(planet)
  planet.ownerPlayerId = effect.playerId
  delta.planets.getOrInsertComputed(planet.id, PlanetDelta.create).ownerPlayerId = effect.playerId
}
