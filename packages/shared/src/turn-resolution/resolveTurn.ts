import { Assert, type Rng } from "@guillaume-docquier/tools-ts"
import { applyEffect } from "#shared/turn-resolution/effects/applyEffect.ts"
import { buildingToEffects } from "#shared/turn-resolution/effects/buildingToEffects.ts"
import { orderToExecutionPlan } from "#shared/turn-resolution/effects/orderToExecutionPlan.ts"
import { resolveContests } from "#shared/turn-resolution/effects/resolveContests.ts"
import { shipToEffects } from "#shared/turn-resolution/effects/shipToEffects.ts"
import { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import type { GameState } from "#shared/turn-resolution/GameState.ts"
import { IndexedGameState } from "#shared/turn-resolution/models/IndexedGameState.ts"

export function resolveTurn(gameState: GameState, rng: Rng): GameStateDelta {
  const state = IndexedGameState.create(gameState)
  const plans = gameState.orders.map((order) => orderToExecutionPlan(order, state))
  const effects = [
    ...plans.flatMap((plan) => plan.effects),
    ...gameState.ships.flatMap(shipToEffects),
    ...gameState.buildings.flatMap((building) => {
      const planet = state.planets.get(building.planetId)
      Assert.isDefined(planet)
      return buildingToEffects({ playerId: planet.ownerPlayerId, building })
    }),
    ...resolveContests(
      plans.flatMap((plan) => plan.contestEntries),
      rng,
    ),
  ]

  const delta = GameStateDelta.create(gameState)
  for (const effect of effects) {
    applyEffect(state, delta, effect)
  }

  return delta
}
