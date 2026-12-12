import type { Credits } from "#shared/domain/players/Credits.ts"
import type { Ability } from "#shared/domain/world/buildings/abilities/Ability.ts"
import { BuildShipAbility } from "#shared/domain/world/buildings/abilities/variants/BuildShipAbility.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import type { Modifier } from "#shared/domain/world/buildings/modifiers/Modifier.ts"
import { ConstructionCapacityModifier } from "#shared/domain/world/buildings/modifiers/variants/ConstructionCapacityModifier.ts"
import type { Passive } from "#shared/domain/world/buildings/passives/Passive.ts"
import { IncomePassive } from "#shared/domain/world/buildings/passives/variants/IncomePassive.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"

type BuildingTrait = {
  baseCost: Credits
  buildableByOrder: boolean
  abilities: Ability[]
  modifiers: Modifier[]
  passives: Passive[]
}

export const BuildingTraits: Record<BuildingType, BuildingTrait> = {
  [BuildingType.COMMAND_CENTER]: {
    baseCost: CreditRules.cost(0),
    buildableByOrder: false,
    abilities: [],
    modifiers: [ConstructionCapacityModifier.create(1)],
    passives: [],
  },
  [BuildingType.MINE]: {
    baseCost: CreditRules.cost(7),
    buildableByOrder: true,
    abilities: [],
    modifiers: [],
    passives: [],
  },
  [BuildingType.REFINERY]: {
    baseCost: CreditRules.cost(12),
    buildableByOrder: true,
    abilities: [],
    modifiers: [],
    passives: [],
  },
  [BuildingType.SHIPYARD]: {
    baseCost: CreditRules.cost(10),
    buildableByOrder: true,
    abilities: [BuildShipAbility.create()],
    modifiers: [],
    passives: [],
  },
  [BuildingType.TRADE_CENTER]: {
    baseCost: CreditRules.cost(5),
    buildableByOrder: true,
    abilities: [],
    modifiers: [],
    passives: [IncomePassive.create(CreditRules.income(5))],
  },
}
