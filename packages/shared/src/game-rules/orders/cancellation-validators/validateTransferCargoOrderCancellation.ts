import { Result, type Enumify } from "@guillaume-docquier/tools-ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import { planInventory } from "#shared/game-rules/resources/InventoryRules.ts"

export type TransferCargoOrderCancellationContext = {
  sourceCapacity: number
  inventory: readonly Resource[]
  committedOrders: readonly Order[]
}
export type TransferCargoOrderCancellationError = Enumify<typeof TransferCargoOrderCancellationError>
export const TransferCargoOrderCancellationError = { INSUFFICIENT_CARGO_SPACE: "INSUFFICIENT_CARGO_SPACE" } as const

export function validateTransferCargoOrderCancellation(
  order: OrderOfType<typeof OrderType.TRANSFER_CARGO>,
  { sourceCapacity, inventory, committedOrders }: TransferCargoOrderCancellationContext,
): Result<void, TransferCargoOrderCancellationError> {
  const remaining = committedOrders.filter((other) => other.id !== order.id)
  const source = planInventory(order.from, sourceCapacity, inventory, remaining)
  return source.free < 0 ? Result.Failure(TransferCargoOrderCancellationError.INSUFFICIENT_CARGO_SPACE) : Result.Success(undefined)
}
