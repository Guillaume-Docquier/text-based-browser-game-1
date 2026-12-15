import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { ModifierType } from "#shared/domain/world/buildings/modifiers/ModifierType.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"

export function constructionCapacity(buildings: ReadonlyArray<Pick<Building, "type">>): number {
  let capacity = 0
  for (const building of buildings) {
    for (const modifier of BuildingTraits[building.type].modifiers) {
      if (modifier.type === ModifierType.CONSTRUCTION_CAPACITY) {
        capacity += modifier.quantity
      }
    }
  }
  return capacity
}
