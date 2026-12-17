import type { Ability } from "#shared/domain/world/ships/abilities/Ability.ts"
import { MoveAbility } from "#shared/domain/world/ships/abilities/variants/MoveAbility.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"

type ShipTrait = {
  readonly abilities: readonly Ability[]
  readonly mass: number
  readonly thrust: number
  readonly cargoSlots: number
}

export const ShipTraits: Record<ShipType, ShipTrait> = {
  [ShipType.SCOUT]: { abilities: [MoveAbility.create()], mass: 0.25, thrust: 16, cargoSlots: 1 },
  [ShipType.TRANSPORT]: { abilities: [MoveAbility.create()], mass: 4, thrust: 64, cargoSlots: 4 },
  [ShipType.COLONY]: { abilities: [MoveAbility.create()], mass: 4, thrust: 64, cargoSlots: 0 },
}
