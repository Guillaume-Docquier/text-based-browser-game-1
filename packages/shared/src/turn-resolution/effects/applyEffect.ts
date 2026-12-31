import { Assert } from "@guillaume-docquier/tools-ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"
import { applyBuildShipEffect } from "./applyBuildShipEffect.ts"
import { applyBuildStructureEffect } from "./applyBuildStructureEffect.ts"
import { applyCreditTransactionEffect } from "./applyCreditTransactionEffect.ts"
import { applyExtractMetalEffect } from "./applyExtractMetalEffect.ts"
import { applyMoveShipEffect } from "./applyMoveShipEffect.ts"
import { applyRemoveShipEffect } from "./applyRemoveShipEffect.ts"
import { applySetPlanetOwnerEffect } from "./applySetPlanetOwnerEffect.ts"
import { applyTransferResourceEffect } from "./applyTransferResourceEffect.ts"

// CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
export function applyEffect(state: WorkingGameState, delta: GameStateDelta, effect: Effect): void {
  switch (effect.type) {
    case EffectType.TRANSFER_RESOURCE:
      applyTransferResourceEffect(state, delta, effect)
      break
    case EffectType.MOVE_SHIP:
      applyMoveShipEffect(state, delta, effect)
      break
    case EffectType.REMOVE_SHIP:
      applyRemoveShipEffect(state, delta, effect)
      break
    case EffectType.SET_PLANET_OWNER:
      applySetPlanetOwnerEffect(state, delta, effect)
      break
    case EffectType.CREDIT_TRANSACTION:
      applyCreditTransactionEffect(state, delta, effect)
      break
    case EffectType.EXTRACT_METAL:
      applyExtractMetalEffect(state, delta, effect)
      break
    case EffectType.BUILD_SHIP:
      applyBuildShipEffect(state, delta, effect)
      break
    case EffectType.BUILD_STRUCTURE:
      applyBuildStructureEffect(state, delta, effect)
      break
    default:
      Assert.isExhausted(effect)
  }
}
