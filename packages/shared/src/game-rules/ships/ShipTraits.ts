import { ShipType } from "#shared/domain/world/ships/ShipType.ts"

export const ShipAbility = { MOVE: "MOVE" } as const

type ShipTrait = {
  readonly abilities: ReadonlyArray<typeof ShipAbility.MOVE>
  readonly mass: number
  readonly thrust: number
  readonly cargoSlots: number
}

export const ShipTraits: Record<ShipType, ShipTrait> = {
  [ShipType.SCOUT]: { abilities: [ShipAbility.MOVE], mass: 0.25, thrust: 16, cargoSlots: 1 },
  [ShipType.TRANSPORT]: { abilities: [ShipAbility.MOVE], mass: 4, thrust: 64, cargoSlots: 4 },
  [ShipType.COLONY]: { abilities: [ShipAbility.MOVE], mass: 4, thrust: 64, cargoSlots: 0 },
}
