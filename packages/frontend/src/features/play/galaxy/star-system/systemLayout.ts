import type { Planet, StarSystem } from "@api-types"
import { Distance, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
export const CENTER = 500
export const VIEWPORT_CENTER = { x: CENTER, y: CENTER }
export const STAR_RADIUS = 45
const INNER_ORBIT_RADIUS = 90
const ORBIT_SPACING = 70
const ORBIT_SPACING_AU = 5
const VIEW_PADDING = 60
const PLANET_RADII = {
  [PlanetSize.SMALL]: 25,
  [PlanetSize.MEDIUM]: 30,
  [PlanetSize.LARGE]: 35,
} as const satisfies Record<PlanetSize, number>

export type PlanetViewModel = Planet & {
  radius: number
  orbitRadius: number
}

function toPlanetViewModels(system: StarSystem): PlanetViewModel[] {
  const planetsByOrbit = system.planets
    .map((planet) => ({
      planet,
      angle: Math.atan2(planet.y - system.star.y, planet.x - system.star.x),
      distance: Math.hypot(planet.x - system.star.x, planet.y - system.star.y),
    }))
    .toSorted((firstPlanet, secondPlanet) => firstPlanet.distance - secondPlanet.distance)

  return planetsByOrbit.map(({ planet, angle, distance }, index) => {
    const distanceAu = Distance.convert(Distance.create(distance, UnitOfDistance.LIGHT_YEARS), UnitOfDistance.ASTRONOMICAL_UNITS).value
    const orbitIndex = system.star.id === SUN_ID ? index : Math.round(distanceAu / ORBIT_SPACING_AU) - 1
    const orbitRadius = INNER_ORBIT_RADIUS + ORBIT_SPACING * orbitIndex

    return {
      ...planet,
      radius: planet.size === null ? 30 : PLANET_RADII[planet.size],
      orbitRadius,
      x: CENTER + Math.cos(angle) * orbitRadius,
      y: CENTER + Math.sin(angle) * orbitRadius,
    }
  })
}

export type SystemLayout = { star: StarSystem["star"]; planets: PlanetViewModel[]; viewRadius: number; scale: number }

export function systemLayout(system: StarSystem): SystemLayout {
  const planets = toPlanetViewModels(system)
  const outer = planets.at(-1)
  const viewRadius = (outer?.orbitRadius ?? 0) + ORBIT_SPACING * 2 + VIEW_PADDING
  const worldRadius = Math.max(...system.planets.map((p) => Math.hypot(p.x - system.star.x, p.y - system.star.y)), 0)
  const scale =
    outer !== undefined && worldRadius > 0
      ? outer.orbitRadius / worldRadius
      : INNER_ORBIT_RADIUS / Distance.in(Distance.create(ORBIT_SPACING_AU, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS)
  return { star: system.star, planets, viewRadius, scale }
}
