import type { GameId } from "#shared/domain/games/GameId.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { ConstructionOrder } from "#shared/domain/world/buildings/ConstructionOrder.ts"
import type { Refinement, RefiningItem } from "#shared/domain/world/buildings/RefineOrder.ts"
import type { ShipbuildOrder } from "#shared/domain/world/buildings/ShipbuildOrder.ts"
import type { Item, ItemId, Pile } from "#shared/domain/world/Item.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { ReleaseItem, ReleaseSelection } from "#shared/domain/world/ReleaseOrder.ts"
import type { ClaimOrder } from "#shared/domain/world/ships/ClaimOrder.ts"
import type { LoadOrder, LoadShip } from "#shared/domain/world/ships/LoadOrder.ts"
import type { Ship, ShipId } from "#shared/domain/world/ships/Ship.ts"
import type { TravelRoute } from "#shared/domain/world/ships/travel.ts"
import type { UnloadOrder, UnloadShip } from "#shared/domain/world/ships/UnloadOrder.ts"

export type TurnState = Readonly<{
  gameId: GameId
  turn: number
  players: ReadonlyArray<{ readonly id: PlayerId }>
  shipbuildOrders: ReadonlyArray<Pick<ShipbuildOrder, "yardId" | "type" | "cost" | "planetId"> & { playerId: PlayerId }>
  claims: ReadonlyArray<
    Pick<ClaimOrder, "shipId" | "planetId"> & { playerId: PlayerId; ship: Pick<Ship, "type" | "ownerPlayerId" | "planetId"> }
  >
  shipMoves: ReadonlyArray<{ cargoIds: readonly ItemId[]; shipId: ShipId; playerId: PlayerId; route: TravelRoute; completedTurns: number }>
  constructionOrders: ReadonlyArray<Pick<ConstructionOrder, "planetId" | "site" | "type" | "cost"> & { playerId: PlayerId }>
  refining: ReadonlyArray<{ order: Refinement; refinery: Building | undefined; inputs: ReadonlyArray<RefiningItem & Item> }>
  unloadOrders: ReadonlyArray<UnloadOrder & { playerId: PlayerId }>
  unloadShips: readonly UnloadShip[]
  loadOrders: ReadonlyArray<LoadOrder & { playerId: PlayerId }>
  loadShips: readonly LoadShip[]
  loadItems: readonly ReleaseItem[]
  releaseOrders: readonly ReleaseSelection[]
  releaseItems: readonly ReleaseItem[]
  mines: ReadonlyArray<Pick<Building, "planetId" | "site"> & { pile: Pile }>
  buildings: ReadonlyArray<Pick<Building, "type" | "planetId">>
  planets: ReadonlyArray<Pick<Planet, "id" | "name" | "ownerPlayerId" | "x" | "y" | "metalProduction" | "remainingMetalDeposit">>
}>
