import type { ResourceView, ShipView } from "@api-types"
import type { Order, OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { InventoryRefType } from "shared/domain/world/InventoryRefType.ts"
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

type InventoryOwner = { type: typeof InventoryRefType.SHIP; ship: ShipView } | { type: typeof InventoryRefType.PLANET; planetId: PlanetId }

function inventoryDetails(owner: InventoryOwner): Pick<InventoryPlan, "ref" | "capacity"> {
  switch (owner.type) {
    case InventoryRefType.SHIP:
      return { ref: InventoryRef.ship({ shipId: owner.ship.id }), capacity: ShipTraits[owner.ship.type].cargoSlots }
    case InventoryRefType.PLANET:
      return { ref: InventoryRef.planet(owner), capacity: PlanetRules.cargoSlots }
  }
}

export function planInventory(owner: InventoryOwner, resources: readonly ResourceView[], orders: readonly Order[]): InventoryPlan {
  const { ref, capacity } = inventoryDetails(owner)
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
