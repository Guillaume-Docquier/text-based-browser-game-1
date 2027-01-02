import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { GameId } from "#shared/domain/games/GameId.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
import { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"

type DraftOrderStubOfType<T extends OrderType> = Partial<UnbrandedProperties<DraftOrderOfType<T>>>

export function createBuildShipDraftOrderStub(
  order?: DraftOrderStubOfType<typeof OrderType.BUILD_SHIP>,
): DraftOrderOfType<typeof OrderType.BUILD_SHIP> {
  return {
    type: OrderType.BUILD_SHIP,
    gameId: GameId.create(order?.gameId ?? 1),
    turn: TurnNumber.create(order?.turn ?? 1),
    playerId: PlayerId.create(order?.playerId),
    shipyardId: BuildingId.create(order?.shipyardId),
    shipType: order?.shipType ?? ShipType.SCOUT,
  }
}

export function createBuildStructureDraftOrderStub(
  order?: DraftOrderStubOfType<typeof OrderType.BUILD_STRUCTURE>,
): DraftOrderOfType<typeof OrderType.BUILD_STRUCTURE> {
  return {
    type: OrderType.BUILD_STRUCTURE,
    gameId: GameId.create(order?.gameId ?? 1),
    turn: TurnNumber.create(order?.turn ?? 1),
    playerId: PlayerId.create(order?.playerId),
    buildingType: order?.buildingType ?? BuildingType.COMMAND_CENTER,
    planetId: PlanetId.create(order?.planetId),
    area: AreaNumber.create(order?.area ?? 1),
  }
}

export function createClaimPlanetDraftOrderStub(
  order?: DraftOrderStubOfType<typeof OrderType.CLAIM_PLANET>,
): DraftOrderOfType<typeof OrderType.CLAIM_PLANET> {
  return {
    type: OrderType.CLAIM_PLANET,
    gameId: GameId.create(order?.gameId ?? 1),
    turn: TurnNumber.create(order?.turn ?? 1),
    playerId: PlayerId.create(order?.playerId),
    shipId: ShipId.create(order?.shipId),
  }
}

export function createMoveShipDraftOrderStub(
  order?: DraftOrderStubOfType<typeof OrderType.MOVE_SHIP>,
): DraftOrderOfType<typeof OrderType.MOVE_SHIP> {
  return {
    gameId: GameId.create(order?.gameId ?? 1),
    turn: TurnNumber.create(order?.turn ?? 1),
    playerId: PlayerId.create(order?.playerId),
    shipId: ShipId.create(order?.shipId),
    type: OrderType.MOVE_SHIP,
    destination: order?.destination ?? BodyRef.planet({ planetId: PlanetId.create() }),
  }
}

export function createTransferCargoDraftOrderStub(
  order?: DraftOrderStubOfType<typeof OrderType.TRANSFER_CARGO>,
): DraftOrderOfType<typeof OrderType.TRANSFER_CARGO> {
  return {
    gameId: GameId.create(order?.gameId ?? 1),
    turn: TurnNumber.create(order?.turn ?? 1),
    playerId: PlayerId.create(order?.playerId),
    type: OrderType.TRANSFER_CARGO,
    from: order?.from ?? InventoryRef.planet({ planetId: PlanetId.create() }),
    to: order?.to ?? InventoryRef.ship({ shipId: ShipId.create() }),
    resourceIds: order?.resourceIds ?? [ResourceId.create()],
  }
}
