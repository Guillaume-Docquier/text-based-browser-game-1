import { Children, type ReactElement } from "react"
import type { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { renderAbility } from "./abilities/renderAbility.tsx"
import { renderModifier } from "./modifiers/renderModifier.tsx"
import { renderPassive } from "./passives/renderPassive.tsx"

export function BuildingTraitItems({
  traits,
}: {
  traits: Pick<(typeof BuildingTraits)[BuildingType], "abilities" | "modifiers" | "passives">
}): ReactElement | null {
  const items = [...traits.modifiers.map(renderModifier), ...traits.passives.map(renderPassive), ...traits.abilities.map(renderAbility)]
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
