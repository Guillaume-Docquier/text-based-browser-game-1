import type { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"

export type SetPlanetOwnerEffect = {
  type: typeof EffectType.SET_PLANET_OWNER
  sourceRef: OrderId
  planetId: PlanetId
  playerId: PlayerId
}
export const SetPlanetOwnerEffect = {
  create: ({ sourceRef, planetId, playerId }: Omit<SetPlanetOwnerEffect, "type">): SetPlanetOwnerEffect => ({
    type: EffectType.SET_PLANET_OWNER,
    sourceRef,
    planetId,
    playerId,
  }),
}
