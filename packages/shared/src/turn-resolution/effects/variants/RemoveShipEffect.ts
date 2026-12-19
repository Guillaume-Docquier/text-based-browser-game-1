import type { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"

export type RemoveShipEffect = {
  type: typeof EffectType.REMOVE_SHIP
  sourceRef: OrderId
  shipId: ShipId
}
export const RemoveShipEffect = {
  create: ({ sourceRef, shipId }: Omit<RemoveShipEffect, "type">): RemoveShipEffect => ({
    type: EffectType.REMOVE_SHIP,
    sourceRef,
    shipId,
  }),
}
