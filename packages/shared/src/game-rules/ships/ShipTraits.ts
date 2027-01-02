import type { Credits } from "#shared/domain/players/Credits.ts"
import type { Ability } from "#shared/domain/world/ships/abilities/Ability.ts"
import { ClaimPlanetAbility } from "#shared/domain/world/ships/abilities/variants/ClaimPlanetAbility.ts"
import { MoveAbility } from "#shared/domain/world/ships/abilities/variants/MoveAbility.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"

type ShipTrait = {
  readonly abilities: readonly Ability[]
  readonly cost: Credits
  readonly dryMass: number
  readonly thrust: number
  readonly cargoSlots: number
  readonly scanRange: number
}

export const ShipTraits: Record<ShipType, ShipTrait> = {
  [ShipType.SCOUT]: {
    cost: CreditRules.cost(10),
    abilities: [MoveAbility.create()],
    dryMass: 0.25,
    thrust: 16,
    cargoSlots: 1,
    scanRange: 2.5,
  },
  [ShipType.TRANSPORT]: {
    cost: CreditRules.cost(20),
    abilities: [MoveAbility.create()],
    dryMass: 4,
    thrust: 64,
    cargoSlots: 4,
    scanRange: 1.5,
  },
  [ShipType.COLONY]: {
    cost: CreditRules.cost(50),
    abilities: [MoveAbility.create(), ClaimPlanetAbility.create()],
    dryMass: 4,
    thrust: 64,
    cargoSlots: 0,
    scanRange: 1.5,
  },
}
