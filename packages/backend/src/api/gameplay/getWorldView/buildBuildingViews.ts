import type { BuildingView } from "./BuildingView.ts"
import type { PlanetViewWithContext } from "./getWorldView.repository.ts"

export function buildBuildingViews(planets: readonly PlanetViewWithContext[]): BuildingView[] {
  return planets.flatMap(({ buildings }) => buildings)
}
