import { Assert } from "@guillaume-docquier/tools-ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { PlayerDelta } from "#shared/turn-resolution/game-state-deltas/PlayerDelta.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"
import type { CreditTransactionEffect } from "./variants/CreditTransactionEffect.ts"

export function applyCreditTransactionEffect(state: WorkingGameState, delta: GameStateDelta, effect: CreditTransactionEffect): void {
  const player = state.players.get(effect.playerId)
  Assert.isDefined(player)
  const { amount } = effect
  state.players.set(player.id, { ...player, credits: Credits.create(player.credits + amount) })
  const change = delta.players.getOrInsertComputed(player.id, PlayerDelta.create)
  change.creditsDelta = CreditsDelta.create(change.creditsDelta + amount)
}
