import { Result, type Enumify } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { InventoryRefType } from "#shared/domain/world/InventoryRefType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"
import { ResourceOrders } from "#shared/game-rules/orders/ResourceOrders.ts"
import { PlanetRules } from "#shared/game-rules/planets/PlanetRules.ts"
import { InventoryRules } from "#shared/game-rules/resources/InventoryRules.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"

export type TransferCargoOrderSubmissionContext = {
  ships: ReadonlyArray<Ship & { cargoCount: number }>
  planets: ReadonlyArray<Pick<Planet, "id" | "ownerPlayerId">>
  selectedResources: ReadonlyArray<Pick<Resource, "id" | "location">>
  committedOrders: readonly Order[]
}
export type TransferCargoOrderSubmissionError = Enumify<typeof TransferCargoOrderSubmissionError>
export const TransferCargoOrderSubmissionError = {
  INVALID_INVENTORIES: "INVALID_INVENTORIES",
  UNAVAILABLE_RESOURCES: "UNAVAILABLE_RESOURCES",
  INSUFFICIENT_CARGO_SPACE: "INSUFFICIENT_CARGO_SPACE",
} as const

function ownedInventory(
  ref: InventoryRef,
  playerId: PlayerId,
  { ships, planets }: TransferCargoOrderSubmissionContext,
): { planetId: PlanetId; freeSlots: number } | undefined {
  if (ref.type === InventoryRefType.PLANET) {
    const planet = planets.find((item) => item.id === ref.planetId)
    return planet?.ownerPlayerId === playerId ? { planetId: planet.id, freeSlots: PlanetRules.cargoSlots } : undefined
  }
  const ship = ships.find((item) => item.id === ref.shipId)
  if (ship?.ownerPlayerId !== playerId) {
    return undefined
  }
  if (!NavigationState.isStationed(ship.navigation)) {
    return undefined
  }
  if (!BodyRef.isPlanet(ship.navigation.at)) {
    return undefined
  }

  return { planetId: ship.navigation.at.planetId, freeSlots: ShipTraits[ship.type].cargoSlots - ship.cargoCount }
}

export function finalizeTransferCargoOrderSubmission(
  draft: DraftOrderOfType<typeof OrderType.TRANSFER_CARGO>,
  context: TransferCargoOrderSubmissionContext,
): Result<OrderOfType<typeof OrderType.TRANSFER_CARGO>, TransferCargoOrderSubmissionError> {
  const { from, to, resourceIds, playerId } = draft
  const sourceInventory = ownedInventory(from, playerId, context)
  const destinationInventory = ownedInventory(to, playerId, context)
  if (sourceInventory === undefined || destinationInventory === undefined) {
    return Result.Failure(TransferCargoOrderSubmissionError.INVALID_INVENTORIES)
  }
  if (sourceInventory.planetId !== destinationInventory.planetId || InventoryRef.equals(from, to)) {
    return Result.Failure(TransferCargoOrderSubmissionError.INVALID_INVENTORIES)
  }

  const { selectedResources, committedOrders } = context
  const availableResourceIds = InventoryRules.contents(from, selectedResources).difference(
    ResourceOrders.getCommittedResourceIds(committedOrders),
  )
  if (resourceIds.length === 0 || !resourceIds.every((id) => availableResourceIds.delete(id))) {
    return Result.Failure(TransferCargoOrderSubmissionError.UNAVAILABLE_RESOURCES)
  }

  const incomingResourceIds = InventoryRules.incoming(to, committedOrders)
  const outgoingResourceIds = InventoryRules.outgoing(to, committedOrders)
  if (resourceIds.length > destinationInventory.freeSlots + outgoingResourceIds.size - incomingResourceIds.size) {
    return Result.Failure(TransferCargoOrderSubmissionError.INSUFFICIENT_CARGO_SPACE)
  }

  return Result.Success({ ...draft, id: OrderId.create(), cost: CreditRules.cost(0) })
}
