import type { GameId } from "#shared/domain/games/GameId.ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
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
  newResources: Resource[]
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
    newResources: [],
  }),
}
