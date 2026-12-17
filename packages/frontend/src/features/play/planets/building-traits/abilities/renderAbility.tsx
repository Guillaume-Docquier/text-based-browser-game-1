import type { ReactElement } from "react"
import type { Ability } from "shared/domain/world/buildings/abilities/Ability.ts"
import { AbilityType } from "shared/domain/world/buildings/abilities/AbilityType.ts"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import type { ConstructionActions } from "../../AreaDetails.tsx"
import { BuildShipAbilityItem } from "./BuildShipAbilityItem.tsx"

export function renderAbility(ability: Ability, buildingId: BuildingId, actions: ConstructionActions | undefined): ReactElement {
  switch (ability.type) {
    case AbilityType.BUILD_SHIP:
      return <BuildShipAbilityItem shipyardId={buildingId} actions={actions} />
  }
}
