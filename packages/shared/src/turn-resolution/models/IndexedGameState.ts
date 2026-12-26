import type { GameState } from "#shared/domain/games/GameState.ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { Player } from "#shared/domain/players/Player.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import type { Star } from "#shared/domain/world/stars/Star.ts"
import type { StarId } from "#shared/domain/world/stars/StarId.ts"

export type IndexedGameState = {
  readonly buildings: ReadonlyMap<BuildingId, Building>
  readonly ships: ReadonlyMap<ShipId, Ship>
  readonly planets: ReadonlyMap<PlanetId, Planet>
  readonly stars: ReadonlyMap<StarId, Star>
}
export const IndexedGameState = {
  create: (state: GameState): IndexedGameState => ({
    buildings: new Map(state.buildings.map((building) => [building.id, building])),
    ships: new Map(state.ships.map((ship) => [ship.id, ship])),
    planets: new Map(state.planets.map((planet) => [planet.id, planet])),
    stars: new Map(state.stars.map((star) => [star.id, star])),
  }),
}

export type WorkingGameState = {
  readonly turn: TurnNumber
  readonly players: Map<PlayerId, Player>
  readonly buildings: Map<BuildingId, Building>
  readonly ships: Map<ShipId, Ship>
  readonly planets: Map<PlanetId, Planet>
  readonly stars: ReadonlyMap<StarId, Star>
  readonly inventory: Resource[]
}

export function createWorkingState(state: GameState, start: IndexedGameState): WorkingGameState {
  return {
    turn: state.turn,
    players: new Map(state.players.map((player) => [player.id, player])),
    buildings: new Map(start.buildings),
    ships: new Map(start.ships),
    planets: new Map(start.planets),
    stars: start.stars,
    inventory: [...state.inventory],
  }
}
