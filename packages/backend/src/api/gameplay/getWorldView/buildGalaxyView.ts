import type { GalaxyView } from "./GalaxyView.ts"
import type { PlanetViewWithContext } from "./getWorldView.repository.ts"
import type { StarView } from "./StarView.ts"

export function buildGalaxyView(stars: readonly StarView[], planets: readonly PlanetViewWithContext[]): GalaxyView {
  const planetsByStarId = Map.groupBy(planets, (row) => row.starId)
  const systems = stars.map((star) => ({
    star,
    planets: (planetsByStarId.get(star.id) ?? []).map(({ planet }) => planet),
  }))
  return { systems }
}
