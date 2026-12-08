import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { BUILDING_DEFINITIONS } from "./buildingDefinitions.ts"
import { addCredits } from "./credits.ts"

export function planetIncome(
  planet: Pick<Planet, "id" | "ownerPlayerId">,
  turnStartBuildings: ReadonlyArray<Pick<Building, "planetId" | "type">>,
  definitions = BUILDING_DEFINITIONS,
): string {
  let total = "0"
  if (planet.ownerPlayerId === null) {
    return total
  }
  for (const building of turnStartBuildings) {
    const income = definitions[building.type].income
    if (building.planetId === planet.id && income > 0) {
      total = addCredits(total, income)
    }
  }
  return total
}
