import { Children, type ReactElement } from "react"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import type { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import type { ConstructionActions } from "../AreaDetails.tsx"
import { renderAbility } from "./abilities/renderAbility.tsx"
import { renderModifier } from "./modifiers/renderModifier.tsx"
import { renderPassive } from "./passives/renderPassive.tsx"

export type OwnedBuilding = {
  buildingId: BuildingId
  actions: ConstructionActions | undefined
}

export function BuildingTraitItems({
  traits,
  metalDensity,
  owned,
}: {
  metalDensity: number
  traits: (typeof BuildingTraits)[BuildingType]
  owned: OwnedBuilding | undefined
}): ReactElement | null {
  const items = [
    ...traits.modifiers.map(renderModifier),
    ...traits.passives.map((passive) => renderPassive(passive, metalDensity)),
    ...traits.abilities.map((ability) => renderAbility(ability, owned)),
  ]
  if (items.length === 0) {
    return null
  }

  return (
    <ul aria-label="Building traits" className="mt-5 space-y-4 border-t pt-4 text-sm">
      {Children.map(items, (item) => (
        <li>{item}</li>
      ))}
    </ul>
  )
}
