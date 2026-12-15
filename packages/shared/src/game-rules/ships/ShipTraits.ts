import { ShipType } from "#shared/domain/world/ships/ShipType.ts"

type ShipTrait = {
  readonly emptyMass: number
  readonly thrust: number
  readonly cargoSlots: number
}

export const ShipTraits: Record<ShipType, ShipTrait> = {
  [ShipType.SCOUT]: { emptyMass: 0.25, thrust: 16, cargoSlots: 1 },
  [ShipType.TRANSPORT]: { emptyMass: 4, thrust: 64, cargoSlots: 4 },
  [ShipType.COLONY]: { emptyMass: 4, thrust: 64, cargoSlots: 0 },
}
