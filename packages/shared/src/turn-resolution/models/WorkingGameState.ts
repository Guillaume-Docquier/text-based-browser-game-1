import type { GameId } from "#shared/domain/games/GameId.ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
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

type DeepMutable<T> = T extends string | number ? T : { -readonly [K in keyof T]: DeepMutable<T[K]> }

export class WorkingGameState {
  public gameId: GameId
  public turn: TurnNumber
  public players: Map<PlayerId, DeepMutable<Player>>
  public buildings: Map<BuildingId, DeepMutable<Building>>
  public ships: Map<ShipId, DeepMutable<Ship>>
  public planets: Map<PlanetId, DeepMutable<Planet>>
  public stars: Map<StarId, DeepMutable<Star>>
  public inventory: Array<DeepMutable<Resource>>

  public static fromGameState({ orders: _orders, ...world }: GameState): WorkingGameState {
    return new WorkingGameState(structuredClone(world))
  }

  private constructor(world: Omit<GameState, "orders">) {
    this.gameId = world.gameId
    this.turn = world.turn
    this.players = new Map(world.players.map((player) => [player.id, player]))
    this.buildings = new Map(world.buildings.map((building) => [building.id, building]))
    this.ships = new Map(world.ships.map((ship) => [ship.id, ship]))
    this.planets = new Map(world.planets.map((planet) => [planet.id, planet]))
    this.stars = new Map(world.stars.map((star) => [star.id, star]))
    this.inventory = [...world.inventory]
  }

  public get nextTurn(): TurnNumber {
    return TurnNumber.create(this.turn + 1)
  }

  public toNextGameState(): GameState {
    return {
      gameId: this.gameId,
      turn: this.nextTurn,
      orders: [],
      players: [...this.players.values()],
      buildings: [...this.buildings.values()],
      ships: [...this.ships.values()],
      planets: [...this.planets.values()],
      stars: [...this.stars.values()],
      inventory: this.inventory,
    }
  }
}
