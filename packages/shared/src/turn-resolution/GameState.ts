import type { GameId } from "#shared/domain/games/GameId.ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import type { Player } from "#shared/domain/players/Player.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"

export type GameState = Readonly<{
  gameId: GameId
  turn: TurnNumber
  orders: readonly Order[]
  players: readonly Player[]
  planets: readonly Planet[]
  buildings: readonly Building[]
}>
