import { Assert, type Rng } from "@guillaume-docquier/tools-ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { applyEffect } from "#shared/turn-resolution/effects/applyEffect.ts"
import { buildingToEffects } from "#shared/turn-resolution/effects/buildingToEffects.ts"
import { orderToExecutionPlan } from "#shared/turn-resolution/effects/orderToExecutionPlan.ts"
import { resolveContests } from "#shared/turn-resolution/effects/resolveContests.ts"
import { shipToEffects } from "#shared/turn-resolution/effects/shipToEffects.ts"
import { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import type { GameState } from "#shared/turn-resolution/GameState.ts"
import { IndexedGameState } from "#shared/turn-resolution/models/IndexedGameState.ts"
import { resolveVisibility, type PlayerVisibility, type ShipMovement } from "#shared/visibility/resolveVisibility.ts"

export type TurnResolution = Readonly<{
  delta: GameStateDelta
  visibility: readonly PlayerVisibility[]
}>

type ResolvedWorld = Pick<GameState, "players" | "ships" | "stars" | "planets" | "buildings">

export function resolveTurn(gameState: GameState, rng: Rng): TurnResolution {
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

  const endState = applyGameStateDelta(gameState, delta)
  const movements = getShipMovements(state, endState)
  const visibility = resolveVisibility({
    turn: TurnNumber.create(gameState.turn + 1),
    playerIds: endState.players.map((player) => player.id),
    stars: endState.stars,
    planets: endState.planets,
    buildings: endState.buildings,
    ships: endState.ships,
    movements,
  })

  return { delta, visibility }
}

function applyGameStateDelta(state: GameState, delta: GameStateDelta): ResolvedWorld {
  const removed = new Set(delta.removedShipIds)
  return {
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

function getShipMovements(start: IndexedGameState, end: ResolvedWorld): ShipMovement[] {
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
