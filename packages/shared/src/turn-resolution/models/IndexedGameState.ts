import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import type { Star } from "#shared/domain/world/stars/Star.ts"
import type { StarId } from "#shared/domain/world/stars/StarId.ts"
import type { GameState } from "#shared/turn-resolution/GameState.ts"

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
