import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"

export const ResourceOrders = {
  getCommittedResourceIds: (orders: readonly Order[]): ReadonlySet<ResourceId> => {
    return new Set(orders.flatMap(getCommittedResourceIds))
  },
}

function getCommittedResourceIds(order: Order): ResourceId[] {
  switch (order.type) {
    case OrderType.CLAIM_PLANET:
    case OrderType.BUILD_STRUCTURE:
    case OrderType.BUILD_SHIP:
    case OrderType.MOVE_SHIP:
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      return []
    case OrderType.TRANSFER_CARGO:
      return order.resourceIds
  }
}
