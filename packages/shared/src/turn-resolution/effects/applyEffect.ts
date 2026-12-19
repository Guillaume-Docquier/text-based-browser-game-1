import { Assert } from "@guillaume-docquier/tools-ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { PlanetDelta } from "#shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import type { IndexedGameState } from "#shared/turn-resolution/models/IndexedGameState.ts"
import { applyBuildShipEffect } from "./applyBuildShipEffect.ts"
import { applyBuildStructureEffect } from "./applyBuildStructureEffect.ts"
import { applyGrantCreditsEffect } from "./applyGrantCreditsEffect.ts"
import { applyMoveShipEffect } from "./applyMoveShipEffect.ts"
import { applySpendCreditsEffect } from "./applySpendCreditsEffect.ts"

export function applyEffect(state: IndexedGameState, delta: GameStateDelta, effect: Effect): void {
  switch (effect.type) {
    case EffectType.MOVE_SHIP:
      applyMoveShipEffect(state, delta, effect)
      break
    case EffectType.REMOVE_SHIP:
      delta.removedShipIds.push(effect.shipId)
      break
    case EffectType.SET_PLANET_OWNER:
      delta.planets.getOrInsertComputed(effect.planetId, PlanetDelta.create).ownerPlayerId = effect.playerId
      break
    case EffectType.SPEND_CREDITS:
      applySpendCreditsEffect(delta, effect)
      break
    case EffectType.GRANT_CREDITS:
      applyGrantCreditsEffect(delta, effect)
      break
    case EffectType.BUILD_SHIP:
      applyBuildShipEffect(state, delta, effect)
      break
    case EffectType.BUILD_STRUCTURE:
      applyBuildStructureEffect(delta, effect)
      break
    default:
      Assert.isExhausted(effect)
  }
}
