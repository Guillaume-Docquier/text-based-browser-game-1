import { Assert } from "@guillaume-docquier/tools-ts"
import type { GameStateDelta } from "../game-state-deltas/GameStateDelta.ts"
import type { WorkingGameState } from "../models/WorkingGameState.ts"
import type { TransferResourceEffect } from "./variants/TransferResourceEffect.ts"

export function applyTransferResourceEffect(state: WorkingGameState, delta: GameStateDelta, effect: TransferResourceEffect): void {
  const resource = state.inventory.get(effect.resourceId)
  Assert.isDefined(resource)
  resource.location = { ...effect.to }
  delta.resources.set(resource.id, { id: resource.id, location: { ...effect.to } })
}
