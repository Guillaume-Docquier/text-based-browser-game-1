import type { GrantCreditsEffect } from "#shared/turn-resolution/effects/variants/GrantCreditsEffect.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { PlayerDelta } from "#shared/turn-resolution/game-state-deltas/PlayerDelta.ts"

export function applyGrantCreditsEffect(delta: GameStateDelta, effect: GrantCreditsEffect): void {
  const playerDelta = delta.players.getOrInsertComputed(effect.playerId, PlayerDelta.create)
  playerDelta.creditsDelta = CreditsDelta.create(playerDelta.creditsDelta + effect.credits)
}
