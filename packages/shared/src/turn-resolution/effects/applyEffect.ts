import { Assert } from "@guillaume-docquier/tools-ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { PlanetDelta } from "#shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"
import { applyBuildShipEffect } from "./applyBuildShipEffect.ts"
import { applyBuildStructureEffect } from "./applyBuildStructureEffect.ts"
import { applyCreditTransactionEffect } from "./applyCreditTransactionEffect.ts"
import { applyExtractMetalEffect } from "./applyExtractMetalEffect.ts"
import { applyMoveShipEffect } from "./applyMoveShipEffect.ts"

export function applyEffect(state: WorkingGameState, delta: GameStateDelta, effect: Effect): void {
  switch (effect.type) {
    case EffectType.MOVE_SHIP:
      applyMoveShipEffect(state, delta, effect)
      break
    case EffectType.REMOVE_SHIP:
      state.ships.delete(effect.shipId)
      delta.removedShipIds.push(effect.shipId)
      break
    case EffectType.SET_PLANET_OWNER: {
      const planet = state.planets.get(effect.planetId)
      Assert.isDefined(planet)
      state.planets.set(planet.id, { ...planet, ownerPlayerId: effect.playerId })
      delta.planets.getOrInsertComputed(effect.planetId, PlanetDelta.create).ownerPlayerId = effect.playerId
      break
    }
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
