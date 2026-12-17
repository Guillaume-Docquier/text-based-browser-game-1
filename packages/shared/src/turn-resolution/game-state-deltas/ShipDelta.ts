import type { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"

export type ShipDelta = {
  id: ShipId
  x?: number
  y?: number
  navigation?: NavigationState
}
export const ShipDelta = {
  create: (id: ShipId): ShipDelta => ({ id }),
}
