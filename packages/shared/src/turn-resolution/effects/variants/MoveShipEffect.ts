import type { BodyRef } from "#shared/domain/world/BodyRef.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"

export type MoveShipEffect = {
  type: typeof EffectType.MOVE_SHIP
  sourceRef: string
  shipId: ShipId
  destination: BodyRef
  speed: number
}
export const MoveShipEffect = {
  create: ({ sourceRef, shipId, destination, speed }: Omit<MoveShipEffect, "type">): MoveShipEffect => ({
    type: EffectType.MOVE_SHIP,
    sourceRef,
    shipId,
    destination,
    speed,
  }),
}
