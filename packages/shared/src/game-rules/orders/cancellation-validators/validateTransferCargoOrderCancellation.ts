import { Assert, Result, type Enumify } from "@guillaume-docquier/tools-ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import { InventoryRefType } from "#shared/domain/world/InventoryRefType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { InventoryRules } from "#shared/game-rules/resources/InventoryRules.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"

export type TransferCargoOrderCancellationContext = {
  sourceShip: (Pick<Ship, "id" | "type"> & { cargoCount: number }) | undefined
  committedOrders: readonly Order[]
}
export type TransferCargoOrderCancellationError = Enumify<typeof TransferCargoOrderCancellationError>
export const TransferCargoOrderCancellationError = { INSUFFICIENT_CARGO_SPACE: "INSUFFICIENT_CARGO_SPACE" } as const

export function validateTransferCargoOrderCancellation(
  order: OrderOfType<typeof OrderType.TRANSFER_CARGO>,
  { sourceShip, committedOrders }: TransferCargoOrderCancellationContext,
): Result<void, TransferCargoOrderCancellationError> {
  if (order.from.type === InventoryRefType.PLANET) {
    return Result.Success(undefined)
  }

  Assert.isTrue(sourceShip?.id === order.from.shipId)
  const otherCommittedOrders = committedOrders.filter((other) => other.id !== order.id)
  const incomingResourceIds = InventoryRules.incoming(order.from, otherCommittedOrders)
  const outgoingResourceIds = InventoryRules.outgoing(order.from, otherCommittedOrders)

  if (sourceShip.cargoCount - outgoingResourceIds.size + incomingResourceIds.size > ShipTraits[sourceShip.type].cargoSlots) {
    return Result.Failure(TransferCargoOrderCancellationError.INSUFFICIENT_CARGO_SPACE)
  }

  return Result.Success(undefined)
}
