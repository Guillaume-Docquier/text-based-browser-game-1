import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"

export const ShipOrders = {
  hasMoveOrder: (shipId: ShipId, committedOrders: readonly Order[]): boolean =>
    committedOrders.some((order) => order.type === OrderType.MOVE_SHIP && order.shipId === shipId),
  hasClaimPlanetOrder: (shipId: ShipId, committedOrders: readonly Order[]): boolean =>
    committedOrders.some((order) => order.type === OrderType.CLAIM_PLANET && order.shipId === shipId),
}
