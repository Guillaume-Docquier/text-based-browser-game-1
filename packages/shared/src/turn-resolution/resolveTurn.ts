import { Assert, type Rng } from "@guillaume-docquier/tools-ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { computeFogOfWarUpdates, type PlayerFogOfWarUpdate, type ShipMovement } from "#shared/fog-of-war/computeFogOfWarUpdates.ts"
import { applyEffect } from "#shared/turn-resolution/effects/applyEffect.ts"
import { buildingToEffects } from "#shared/turn-resolution/effects/buildingToEffects.ts"
import { orderToExecutionPlan } from "#shared/turn-resolution/effects/orderToExecutionPlan.ts"
import { resolveContests } from "#shared/turn-resolution/effects/resolveContests.ts"
import { shipToEffects } from "#shared/turn-resolution/effects/shipToEffects.ts"
import { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { IndexedGameState } from "#shared/turn-resolution/models/IndexedGameState.ts"
import { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"
import { byEffectDependencies } from "./effects/byEffectDependencies.ts"

export type TurnResolution = Readonly<{
  gameStateDelta: GameStateDelta
  fogOfWarUpdates: readonly PlayerFogOfWarUpdate[]
}>

export function resolveTurn(gameState: GameState, rng: Rng): TurnResolution {
  const indexedGameState = IndexedGameState.create(gameState)

  const orderExecutionPlans = gameState.orders.map((order) => orderToExecutionPlan(order, indexedGameState))

  const effects = [
    ...orderExecutionPlans.flatMap((plan) => plan.effects),
    ...gameState.ships.flatMap(shipToEffects),
    ...gameState.buildings.flatMap((building) => {
      const planet = indexedGameState.planets.get(building.planetId)
      Assert.isDefined(planet)
      return buildingToEffects(building, planet)
    }),
    ...resolveContests(
      orderExecutionPlans.flatMap((plan) => plan.contestEntries),
      rng,
    ),
  ]

  effects.sort(byEffectDependencies)

  const nextTurn = TurnNumber.next(gameState.turn)
  const gameStateDelta = GameStateDelta.create({ gameId: gameState.gameId, nextTurn })
  const workingGameState = WorkingGameState.fromGameState(gameState)
  for (const effect of effects) {
    applyEffect(workingGameState, gameStateDelta, effect)
  }

  const nextGameState = WorkingGameState.toGameState(workingGameState, nextTurn)
  const movements = computeShipMovements(indexedGameState, nextGameState)
  const fogOfWarUpdates = computeFogOfWarUpdates(nextGameState, movements)

  return { gameStateDelta, fogOfWarUpdates }
}

function computeShipMovements(start: IndexedGameState, end: GameState): ShipMovement[] {
  const movements: ShipMovement[] = []
  for (const ship of end.ships) {
    const previous = start.ships.get(ship.id)
    if (previous === undefined || (previous.x === ship.x && previous.y === ship.y)) {
      continue
    }

    movements.push({ shipId: ship.id, from: previous, to: ship })
  }
  return movements
}
