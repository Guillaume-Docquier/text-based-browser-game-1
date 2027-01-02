import type { GameStateDelta } from "../game-state-deltas/GameStateDelta.ts"
import { ResourceDelta } from "../game-state-deltas/ResourceDelta.ts"
import type { WorkingGameState } from "../models/WorkingGameState.ts"
import type { TransferResourceEffect } from "./variants/TransferResourceEffect.ts"

export function applyTransferResourceEffect(state: WorkingGameState, delta: GameStateDelta, effect: TransferResourceEffect): void {
  const { resourceId, to } = effect
  state.inventory.transfer(resourceId, to)
  delta.resources.getOrInsertComputed(resourceId, ResourceDelta.create).location = { ...to }
}
