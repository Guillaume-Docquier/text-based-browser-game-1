import type { GameId } from "#shared/domain/games/GameId.ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { Player } from "#shared/domain/players/Player.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import type { Star } from "#shared/domain/world/stars/Star.ts"
import type { StarId } from "#shared/domain/world/stars/StarId.ts"

type DeepMutable<T> = T extends string | number ? T : { -readonly [K in keyof T]: DeepMutable<T[K]> }

export type WorkingGameState = {
  gameId: GameId
  turn: TurnNumber
  players: Map<PlayerId, DeepMutable<Player>>
  buildings: Map<BuildingId, DeepMutable<Building>>
  ships: Map<ShipId, DeepMutable<Ship>>
  planets: Map<PlanetId, DeepMutable<Planet>>
  stars: Map<StarId, DeepMutable<Star>>
  inventory: Map<ResourceId, DeepMutable<Resource>>
}
export const WorkingGameState = {
  fromGameState: ({ orders: _orders, ...world }: GameState): WorkingGameState => {
    const copy = structuredClone(world)
    return {
      gameId: copy.gameId,
      turn: copy.turn,
      players: new Map(copy.players.map((player) => [player.id, player])),
      buildings: new Map(copy.buildings.map((building) => [building.id, building])),
      ships: new Map(copy.ships.map((ship) => [ship.id, ship])),
      planets: new Map(copy.planets.map((planet) => [planet.id, planet])),
      stars: new Map(copy.stars.map((star) => [star.id, star])),
      inventory: new Map(copy.inventory.map((item) => [item.id, item])),
    }
  },
  toGameState: (workingGameState: WorkingGameState, nextTurn: TurnNumber): GameState => ({
    gameId: workingGameState.gameId,
    turn: nextTurn,
    orders: [],
    players: [...workingGameState.players.values()],
    buildings: [...workingGameState.buildings.values()],
    ships: [...workingGameState.ships.values()],
    planets: [...workingGameState.planets.values()],
    stars: [...workingGameState.stars.values()],
    inventory: [...workingGameState.inventory.values()],
  }),
}
