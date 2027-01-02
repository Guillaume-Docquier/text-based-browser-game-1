import type { ResourceView, ShipView } from "@api-types"
import type { Order, OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { ResourceOrders } from "shared/game-rules/orders/ResourceOrders.ts"
import { PlanetRules } from "shared/game-rules/planets/PlanetRules.ts"
import { InventoryRules } from "shared/game-rules/resources/InventoryRules.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"

export type InventoryPlan = {
  ref: InventoryRef
  capacity: number
  actual: ResourceView[]
  retained: ResourceView[]
  projected: ResourceView[]
  available: ResourceView[]
  incoming: ResourceView[]
  outgoing: ResourceView[]
  transfers: Array<OrderOfType<typeof OrderType.TRANSFER_CARGO>>
  occupied: number
  free: number
}

export function planInventory(
  owner: { ship: ShipView } | { planetId: PlanetId },
  resources: readonly ResourceView[],
  orders: readonly Order[],
): InventoryPlan {
  const ref = "ship" in owner ? InventoryRef.ship({ shipId: owner.ship.id }) : InventoryRef.planet(owner)
  const capacity = "ship" in owner ? ShipTraits[owner.ship.type].cargoSlots : PlanetRules.cargoSlots
  const contents = InventoryRules.contents(ref, resources)
  const incomingIds = InventoryRules.incoming(ref, orders)
  const outgoingIds = InventoryRules.outgoing(ref, orders)
  const committed = ResourceOrders.getCommittedResourceIds(orders)

  const actual = resources.filter((item) => contents.has(item.id))
  const retained = actual.filter((item) => !outgoingIds.has(item.id))
  const incoming = resources.filter((item) => incomingIds.has(item.id))
  const occupied = retained.length + incomingIds.size
  const transfers = orders.filter(
    (order): order is OrderOfType<typeof OrderType.TRANSFER_CARGO> =>
      order.type === OrderType.TRANSFER_CARGO && (InventoryRef.equals(ref, order.from) || InventoryRef.equals(ref, order.to)),
  )

  return {
    ref,
    capacity,
    actual,
    retained,
    projected: [...retained, ...incoming],
    available: actual.filter((item) => !committed.has(item.id)),
    incoming,
    outgoing: actual.filter((item) => outgoingIds.has(item.id)),
    transfers,
    occupied,
    free: capacity - occupied,
  }
}
