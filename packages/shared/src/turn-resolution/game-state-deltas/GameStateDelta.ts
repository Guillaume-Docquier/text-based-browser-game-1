import type { GameId } from "#shared/domain/games/GameId.ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import type { PlanetDelta } from "#shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import type { PlayerDelta } from "#shared/turn-resolution/game-state-deltas/PlayerDelta.ts"
import type { ShipDelta } from "#shared/turn-resolution/game-state-deltas/ShipDelta.ts"

export type GameStateDelta = Readonly<{
  gameId: GameId
  nextTurn: TurnNumber
  players: Map<PlayerId, PlayerDelta>
  ships: Map<ShipId, ShipDelta>
  planets: Map<PlanetId, PlanetDelta>
  removedShipIds: ShipId[]
  newShips: Ship[]
  newBuildings: Building[]
}>
export const GameStateDelta = {
  create: ({ gameId, turn }: Pick<GameState, "gameId" | "turn">): GameStateDelta => ({
    gameId,
    nextTurn: TurnNumber.create(turn + 1),
    players: new Map(),
    ships: new Map(),
    planets: new Map(),
    removedShipIds: [],
    newShips: [],
    newBuildings: [],
  }),
  apply: (delta: GameStateDelta, state: GameState): GameState => {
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
  },
}
