import type { GameState } from "#shared/domain/games/GameState.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { InventoryIndex } from "./InventoryIndex.ts"

export type IndexedGameState = {
  readonly inventory: Pick<InventoryIndex, "contents">
  readonly ships: ReadonlyMap<ShipId, Ship>
  readonly planets: ReadonlyMap<PlanetId, Planet>
}
export const IndexedGameState = {
  create: (state: GameState): IndexedGameState => ({
    inventory: new InventoryIndex(state.inventory),
    ships: new Map(state.ships.map((ship) => [ship.id, ship])),
    planets: new Map(state.planets.map((planet) => [planet.id, planet])),
  }),
}
