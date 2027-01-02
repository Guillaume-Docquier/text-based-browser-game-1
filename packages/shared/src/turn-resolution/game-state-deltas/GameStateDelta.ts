import type { GameId } from "#shared/domain/games/GameId.ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import type { PlanetDelta } from "#shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import type { PlayerDelta } from "#shared/turn-resolution/game-state-deltas/PlayerDelta.ts"
import type { ResourceDelta } from "#shared/turn-resolution/game-state-deltas/ResourceDelta.ts"
import type { ShipDelta } from "#shared/turn-resolution/game-state-deltas/ShipDelta.ts"

export type GameStateDelta = Readonly<{
  gameId: GameId
  nextTurn: TurnNumber
  players: Map<PlayerId, PlayerDelta>
  ships: Map<ShipId, ShipDelta>
  planets: Map<PlanetId, PlanetDelta>
  resources: Map<ResourceId, ResourceDelta>
  removedShipIds: ShipId[]
  newShips: Ship[]
  newBuildings: Building[]
  newResources: Resource[]
}>
export const GameStateDelta = {
  create: ({ gameId, nextTurn }: Pick<GameStateDelta, "gameId" | "nextTurn">): GameStateDelta => ({
    gameId,
    nextTurn,
    players: new Map(),
    ships: new Map(),
    planets: new Map(),
    resources: new Map(),
    removedShipIds: [],
    newShips: [],
    newBuildings: [],
    newResources: [],
  }),
}
