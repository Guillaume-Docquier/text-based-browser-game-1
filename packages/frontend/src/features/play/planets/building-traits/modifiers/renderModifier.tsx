import type { ReactElement } from "react"
import type { Modifier } from "shared/domain/world/buildings/modifiers/Modifier.ts"
import { ModifierType } from "shared/domain/world/buildings/modifiers/ModifierType.ts"
import { ConstructionCapacityModifierItem } from "./ConstructionCapacityModifierItem.tsx"

export function renderModifier(modifier: Modifier): ReactElement {
  switch (modifier.type) {
    case ModifierType.CONSTRUCTION_CAPACITY:
      return <ConstructionCapacityModifierItem modifier={modifier} />
  }
}
