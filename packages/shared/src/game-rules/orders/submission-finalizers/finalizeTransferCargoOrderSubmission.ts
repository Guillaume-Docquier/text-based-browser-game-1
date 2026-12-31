import { Result, type Enumify } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { InventoryRefType } from "#shared/domain/world/InventoryRefType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"
import { PlanetRules } from "#shared/game-rules/planets/PlanetRules.ts"
import { planInventory, type TransferOrder } from "#shared/game-rules/resources/InventoryRules.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"

export type TransferCargoOrderSubmissionContext = {
  ships: readonly Ship[]
  planets: ReadonlyArray<Pick<Planet, "id" | "ownerPlayerId">>
  inventory: readonly Resource[]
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
): { planetId: PlanetId; capacity: number } | undefined {
  if (ref.type === InventoryRefType.PLANET) {
    const planet = planets.find((item) => item.id === ref.planetId)
    return planet?.ownerPlayerId === playerId ? { planetId: planet.id, capacity: PlanetRules.cargoSlots } : undefined
  }
  const ship = ships.find((item) => item.id === ref.shipId)
  if (ship?.ownerPlayerId !== playerId || !ShipRules.isStationed(ship) || ship.navigation.at.type !== BodyRefType.PLANET) {
    return undefined
  }
  return { planetId: ship.navigation.at.planetId, capacity: ShipTraits[ship.type].cargoSlots }
}

export function finalizeTransferCargoOrderSubmission(
  draft: DraftOrderOfType<typeof OrderType.TRANSFER_CARGO>,
  context: TransferCargoOrderSubmissionContext,
): Result<TransferOrder, TransferCargoOrderSubmissionError> {
  const { from, to, resourceIds, playerId } = draft
  const source = ownedInventory(from, playerId, context)
  const destination = ownedInventory(to, playerId, context)
  if (source === undefined || destination === undefined) {
    return Result.Failure(TransferCargoOrderSubmissionError.INVALID_INVENTORIES)
  }
  if (source.planetId !== destination.planetId || InventoryRef.equals(from, to)) {
    return Result.Failure(TransferCargoOrderSubmissionError.INVALID_INVENTORIES)
  }
  const { inventory, committedOrders } = context
  const available = new Set(planInventory(from, source.capacity, inventory, committedOrders).available.map((resource) => resource.id))
  if (resourceIds.length === 0 || !resourceIds.every((id) => available.delete(id))) {
    return Result.Failure(TransferCargoOrderSubmissionError.UNAVAILABLE_RESOURCES)
  }
  if (resourceIds.length > planInventory(to, destination.capacity, inventory, committedOrders).free) {
    return Result.Failure(TransferCargoOrderSubmissionError.INSUFFICIENT_CARGO_SPACE)
  }
  return Result.Success({ ...draft, id: OrderId.create(), cost: CreditRules.cost(0) })
}
