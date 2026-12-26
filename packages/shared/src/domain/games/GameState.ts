import type { GameId } from "#shared/domain/games/GameId.ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import type { Player } from "#shared/domain/players/Player.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { Star } from "#shared/domain/world/stars/Star.ts"

export type GameState = Readonly<{
  gameId: GameId
  turn: TurnNumber
  players: readonly Player[]
  ships: readonly Ship[]
  stars: readonly Star[]
  planets: readonly Planet[]
  buildings: readonly Building[]
  inventory: readonly Resource[]
  orders: readonly Order[]
}>
