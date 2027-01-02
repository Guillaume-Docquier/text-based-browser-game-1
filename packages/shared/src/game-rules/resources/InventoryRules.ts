import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"

export const InventoryRules = {
  contents: (ref: InventoryRef, resources: ReadonlyArray<Pick<Resource, "id" | "location">>): ReadonlySet<ResourceId> =>
    new Set(
      resources
        .values()
        .filter((item) => InventoryRef.equals(ref, item.location))
        .map((item) => item.id),
    ),
  incoming: (ref: InventoryRef, orders: readonly Order[]): ReadonlySet<ResourceId> =>
    new Set(
      orders.flatMap((order) => (order.type === OrderType.TRANSFER_CARGO && InventoryRef.equals(ref, order.to) ? order.resourceIds : [])),
    ),
  outgoing: (ref: InventoryRef, orders: readonly Order[]): ReadonlySet<ResourceId> =>
    new Set(
      orders.flatMap((order) => (order.type === OrderType.TRANSFER_CARGO && InventoryRef.equals(ref, order.from) ? order.resourceIds : [])),
    ),
}
