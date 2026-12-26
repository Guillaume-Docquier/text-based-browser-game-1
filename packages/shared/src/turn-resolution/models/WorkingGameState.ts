import type { GameId } from "#shared/domain/games/GameId.ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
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

export type WorkingGameState = {
  readonly gameId: GameId
  readonly turn: TurnNumber
  readonly orders: readonly Order[]
  readonly players: Map<PlayerId, Player>
  readonly buildings: Map<BuildingId, Building>
  readonly ships: Map<ShipId, Ship>
  readonly planets: Map<PlanetId, Planet>
  readonly stars: ReadonlyMap<StarId, Star>
  readonly inventory: Resource[]
}
export const WorkingGameState = {
  fromGameState: (gameState: GameState): WorkingGameState => ({
    gameId: gameState.gameId,
    turn: gameState.turn,
    orders: gameState.orders,
    players: new Map(gameState.players.map((player) => [player.id, player])),
    buildings: new Map(gameState.buildings.map((building) => [building.id, building])),
    ships: new Map(gameState.ships.map((ship) => [ship.id, ship])),
    planets: new Map(gameState.planets.map((planet) => [planet.id, planet])),
    stars: new Map(gameState.stars.map((star) => [star.id, star])),
    inventory: [...gameState.inventory],
  }),
  toGameState: (workingGameState: WorkingGameState): GameState => ({
    gameId: workingGameState.gameId,
    turn: workingGameState.turn,
    orders: workingGameState.orders,
    players: [...workingGameState.players.values()],
    buildings: [...workingGameState.buildings.values()],
    ships: [...workingGameState.ships.values()],
    planets: [...workingGameState.planets.values()],
    stars: [...workingGameState.stars.values()],
    inventory: [...workingGameState.inventory],
  }),
}
