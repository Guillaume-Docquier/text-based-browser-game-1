import type { Rng } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { buildingToEffects } from "#shared/game-rules/buildings/buildingToEffects.ts"
import { buildOrderToEffects } from "#shared/game-rules/buildings/buildOrderToEffects.ts"
import type { Effect } from "#shared/game-rules/effects/Effect.ts"
import { EffectType } from "#shared/game-rules/effects/EffectType.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { PlayerDelta } from "#shared/turn-resolution/game-state-deltas/PlayerDelta.ts"
import type { GameState } from "#shared/turn-resolution/GameState.ts"

export function resolveTurn(gameState: GameState, _rng: Rng): GameStateDelta {
  const planetsById = new Map(gameState.planets.map((planet) => [planet.id, planet]))

  const effects = gameState.buildings.flatMap((building) =>
    // oxlint-disable-next-line typescript/no-non-null-assertion -- All buildings are expected to be on planets
    buildingToEffects({ playerId: planetsById.get(building.planetId)!.ownerPlayerId, building }),
  )

  const gameStateDelta = GameStateDelta.create(gameState)
  for (const effect of effects) {
    applyEffect(gameStateDelta, effect)
  }
  for (const order of gameState.constructionOrders) {
    for (const effect of buildOrderToEffects(order)) {
      applyEffect(gameStateDelta, effect)
    }
  }

  return gameStateDelta
}

function applyEffect(gameStateDelta: GameStateDelta, effect: Effect): void {
  switch (effect.type) {
    case EffectType.GRANT_CREDITS:
      applyCreditsDelta(gameStateDelta, effect.playerId, effect.credits)
      break
    case EffectType.SPEND_CREDITS:
      applyCreditsDelta(gameStateDelta, effect.playerId, 0 - effect.credits)
      break
    case EffectType.CONSTRUCT_BUILDING:
      gameStateDelta.constructedBuildings.push(effect.building)
      break
  }
}

function applyCreditsDelta(gameStateDelta: GameStateDelta, playerId: PlayerId, amount: number): void {
  const playerDelta = gameStateDelta.players.getOrInsertComputed(playerId, () => PlayerDelta.create(playerId))
  playerDelta.creditsDelta = CreditsDelta.create(playerDelta.creditsDelta + amount)
}
