import type { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import type { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"

export type BuildShipEffect = {
  type: typeof EffectType.BUILD_SHIP
  sourceRef: OrderId
  playerId: PlayerId
  shipyardId: BuildingId
  shipType: ShipType
}
export const BuildShipEffect = {
  create: ({ sourceRef, playerId, shipyardId, shipType }: Omit<BuildShipEffect, "type">): BuildShipEffect => ({
    type: EffectType.BUILD_SHIP,
    sourceRef,
    playerId,
    shipyardId,
    shipType,
  }),
}
