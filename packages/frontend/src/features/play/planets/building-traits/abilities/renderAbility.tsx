import type { ReactElement } from "react"
import type { Ability } from "shared/domain/world/buildings/abilities/Ability.ts"
import { AbilityType } from "shared/domain/world/buildings/abilities/AbilityType.ts"
import { BuildShipAbilityItem } from "./BuildShipAbilityItem.tsx"

export function renderAbility(ability: Ability): ReactElement {
  switch (ability.type) {
    case AbilityType.BUILD_SHIP:
      return <BuildShipAbilityItem />
  }
}
