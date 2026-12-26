import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"
import type { RemoveShipEffect } from "./variants/RemoveShipEffect.ts"

export function applyRemoveShipEffect(state: WorkingGameState, delta: GameStateDelta, effect: RemoveShipEffect): void {
  state.ships.delete(effect.shipId)
  delta.removedShipIds.push(effect.shipId)
}
