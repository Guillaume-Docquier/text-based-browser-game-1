import type { Credits } from "#shared/domain/players/Credits.ts"
import type { Ability } from "#shared/domain/world/buildings/abilities/Ability.ts"
import { BuildShipAbility } from "#shared/domain/world/buildings/abilities/variants/BuildShipAbility.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import type { Modifier } from "#shared/domain/world/buildings/modifiers/Modifier.ts"
import { ConstructionCapacityModifier } from "#shared/domain/world/buildings/modifiers/variants/ConstructionCapacityModifier.ts"
import type { Passive } from "#shared/domain/world/buildings/passives/Passive.ts"
import { IncomePassive } from "#shared/domain/world/buildings/passives/variants/IncomePassive.ts"
import { MetalExtractionPassive } from "#shared/domain/world/buildings/passives/variants/MetalExtractionPassive.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"

type BuildingTrait = {
  cost: Credits
  abilities: Ability[]
  modifiers: Modifier[]
  passives: Passive[]
}

export const BuildingTraits: Record<BuildingType, BuildingTrait> = {
  [BuildingType.COMMAND_CENTER]: {
    cost: CreditRules.cost(9),
    abilities: [],
    modifiers: [ConstructionCapacityModifier.create(1)],
    passives: [],
  },
  [BuildingType.MINE]: {
    cost: CreditRules.cost(7),
    abilities: [],
    modifiers: [],
    passives: [MetalExtractionPassive.create()],
  },
  [BuildingType.REFINERY]: {
    cost: CreditRules.cost(12),
    abilities: [],
    modifiers: [],
    passives: [],
  },
  [BuildingType.SHIPYARD]: {
    cost: CreditRules.cost(10),
    abilities: [BuildShipAbility.create()],
    modifiers: [],
    passives: [],
  },
  [BuildingType.TRADE_CENTER]: {
    cost: CreditRules.cost(5),
    abilities: [],
    modifiers: [],
    passives: [IncomePassive.create(CreditRules.income(5))],
  },
}
