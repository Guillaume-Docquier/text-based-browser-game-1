import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"

export type TransferOrder = OrderOfType<typeof OrderType.TRANSFER_CARGO>
export type InventoryPlan = {
  actual: Resource[]
  retained: Resource[]
  projected: Resource[]
  available: Resource[]
  incoming: Resource[]
  outgoing: Resource[]
  transfers: TransferOrder[]
  occupied: number
  free: number
}

export function inventoryContents(ref: InventoryRef, resources: Iterable<Resource>): Resource[] {
  return Iterator.from(resources)
    .filter((item) => InventoryRef.equals(ref, item.location))
    .toArray()
}

export function planInventory(
  ref: InventoryRef,
  capacity: number,
  resources: readonly Resource[],
  orders: readonly Order[],
): InventoryPlan {
  const transfers = orders.filter(
    (order): order is TransferOrder =>
      order.type === OrderType.TRANSFER_CARGO && (InventoryRef.equals(ref, order.from) || InventoryRef.equals(ref, order.to)),
  )
  const incomingIds = new Set(transfers.filter((order) => InventoryRef.equals(ref, order.to)).flatMap((order) => order.resourceIds))
  const outgoingIds = new Set(transfers.filter((order) => InventoryRef.equals(ref, order.from)).flatMap((order) => order.resourceIds))
  const committed = new Set<ResourceId>(orders.flatMap((order) => ("resourceIds" in order ? order.resourceIds : [])))
  const actual = inventoryContents(ref, resources)
  const retained = actual.filter((item) => !outgoingIds.has(item.id))
  const incoming = resources.filter((item) => incomingIds.has(item.id))
  // CONSTRAINT: Validation can load only the two endpoints. Count incoming ids even if their resources are in a third inventory.
  const occupied = retained.length + incomingIds.size
  return {
    actual,
    transfers,
    occupied,
    free: capacity - occupied,
    available: actual.filter((item) => !committed.has(item.id)),
    retained,
    incoming,
    projected: [...retained, ...incoming],
    outgoing: actual.filter((item) => outgoingIds.has(item.id)),
  }
}
