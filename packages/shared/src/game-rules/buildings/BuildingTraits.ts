import type { Ability } from "#shared/domain/world/buildings/abilities/Ability.ts"
import { BuildShipAbility } from "#shared/domain/world/buildings/abilities/variants/BuildShipAbility.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import type { Modifier } from "#shared/domain/world/buildings/modifiers/Modifier.ts"
import { ConstructionCapacityModifier } from "#shared/domain/world/buildings/modifiers/variants/ConstructionCapacityModifier.ts"
import type { Passive } from "#shared/domain/world/buildings/passives/Passive.ts"
import { IncomePassive } from "#shared/domain/world/buildings/passives/variants/IncomePassive.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"

type BuildingTrait = {
  abilities: Ability[]
  modifiers: Modifier[]
  passives: Passive[]
}

export const BuildingTraits: Record<BuildingType, BuildingTrait> = {
  [BuildingType.COMMAND_CENTER]: {
    abilities: [],
    modifiers: [ConstructionCapacityModifier.create(1)],
    passives: [],
  },
  [BuildingType.MINE]: {
    abilities: [],
    modifiers: [],
    passives: [],
  },
  [BuildingType.REFINERY]: {
    abilities: [],
    modifiers: [],
    passives: [],
  },
  [BuildingType.SHIPYARD]: {
    abilities: [BuildShipAbility.create()],
    modifiers: [],
    passives: [],
  },
  [BuildingType.TRADE_CENTER]: {
    abilities: [],
    modifiers: [],
    passives: [IncomePassive.create(CreditRules.income(5))],
  },
}
