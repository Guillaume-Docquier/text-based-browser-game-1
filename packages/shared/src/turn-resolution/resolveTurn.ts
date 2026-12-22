import { Assert, type Rng } from "@guillaume-docquier/tools-ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { computeFogOfWarUpdates, type PlayerFogOfWarUpdate, type ShipMovement } from "#shared/fog-of-war/computeFogOfWarUpdates.ts"
import { applyEffect } from "#shared/turn-resolution/effects/applyEffect.ts"
import { buildingToEffects } from "#shared/turn-resolution/effects/buildingToEffects.ts"
import { orderToExecutionPlan } from "#shared/turn-resolution/effects/orderToExecutionPlan.ts"
import { resolveContests } from "#shared/turn-resolution/effects/resolveContests.ts"
import { shipToEffects } from "#shared/turn-resolution/effects/shipToEffects.ts"
import { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { IndexedGameState } from "#shared/turn-resolution/models/IndexedGameState.ts"

export type TurnResolution = Readonly<{
  gameStateDelta: GameStateDelta
  fogOfWarUpdates: readonly PlayerFogOfWarUpdate[]
}>

export function resolveTurn(gameState: GameState, rng: Rng): TurnResolution {
  const indexedGameState = IndexedGameState.create(gameState)
  const plans = gameState.orders.map((order) => orderToExecutionPlan(order, indexedGameState))
  const effects = [
    ...plans.flatMap((plan) => plan.effects),
    ...gameState.ships.flatMap(shipToEffects),
    ...gameState.buildings.flatMap((building) => {
      const planet = indexedGameState.planets.get(building.planetId)
      Assert.isDefined(planet)
      return buildingToEffects({ playerId: planet.ownerPlayerId, building })
    }),
    ...resolveContests(
      plans.flatMap((plan) => plan.contestEntries),
      rng,
    ),
  ]

  const gameStateDelta = GameStateDelta.create(gameState)
  for (const effect of effects) {
    applyEffect(indexedGameState, gameStateDelta, effect)
  }

  const nextGameState = applyGameStateDelta(gameState, gameStateDelta)
  const movements = getShipMovements(indexedGameState, nextGameState)
  const fogOfWarUpdates = computeFogOfWarUpdates(nextGameState, movements)

  return { gameStateDelta, fogOfWarUpdates }
}

function applyGameStateDelta(state: GameState, delta: GameStateDelta): GameState {
  const removed = new Set(delta.removedShipIds)
  return {
    gameId: state.gameId,
    turn: delta.nextTurn,
    orders: [],
    stars: state.stars,
    players: state.players.map((player) => {
      const change = delta.players.get(player.id)
      if (change === undefined || change.creditsDelta === 0) {
        return player
      }
      return { ...player, credits: Credits.create(player.credits + change.creditsDelta) }
    }),
    planets: state.planets.map((planet) => {
      const change = delta.planets.get(planet.id)
      return change !== undefined ? { ...planet, ...change } : planet
    }),
    buildings: [...state.buildings, ...delta.newBuildings],
    ships: [...state.ships, ...delta.newShips]
      .filter((ship) => !removed.has(ship.id))
      .map((ship) => {
        const change = delta.ships.get(ship.id)
        return change !== undefined ? { ...ship, ...change } : ship
      }),
  }
}

function getShipMovements(start: IndexedGameState, end: GameState): ShipMovement[] {
  const movements: ShipMovement[] = []
  for (const ship of end.ships) {
    const previous = start.ships.get(ship.id)
    if (previous === undefined || (previous.x === ship.x && previous.y === ship.y)) {
      continue
    }

    movements.push({ shipId: ship.id, from: { x: previous.x, y: previous.y }, to: { x: ship.x, y: ship.y } })
  }
  return movements
}
