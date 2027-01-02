import type { ReactElement } from "react"
import type { Ability } from "shared/domain/world/buildings/abilities/Ability.ts"
import { AbilityType } from "shared/domain/world/buildings/abilities/AbilityType.ts"
import type { OwnedBuilding } from "../BuildingTraitItems.tsx"
import { BuildShipAbilityItem } from "./BuildShipAbilityItem.tsx"

export function renderAbility(ability: Ability, owned: OwnedBuilding | undefined): ReactElement {
  switch (ability.type) {
    case AbilityType.BUILD_SHIP:
      return <BuildShipAbilityItem owned={owned} />
  }
}
