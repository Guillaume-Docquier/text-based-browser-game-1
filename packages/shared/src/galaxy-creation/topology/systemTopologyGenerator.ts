import { Distance, type Rng, Range, Scalar, UnitOfDistance, type XY } from "@guillaume-docquier/tools-ts"
import { type PlanetTopology, planetTopologyGenerator } from "#shared/galaxy-creation/topology/planetTopologyGenerator.ts"
import { type StarTopology, starTopologyGenerator } from "#shared/galaxy-creation/topology/starTopologyGenerator.ts"

export type SystemTopology = {
  star: StarTopology
  planets: PlanetTopology[]
}

const ORBIT_SPACING_AU = 5
const NB_ORBITS = 10
const POSSIBLE_ORBITS_AU = Array.from({ length: NB_ORBITS }, (_, i) => (i + 1) * ORBIT_SPACING_AU)
const MAX_ORBIT_LIGHT_YEARS = Distance.in(
  Distance.create(NB_ORBITS * ORBIT_SPACING_AU, UnitOfDistance.ASTRONOMICAL_UNITS),
  UnitOfDistance.LIGHT_YEARS,
)

const PLANETS_RANGE = Range.integer({ min: 3, max: 7 })

function fitOrbitInCell(position: number): number {
  const lower = Math.floor(position)
  const upper = lower + 1
  // CONSTRAINT: The upper boundary belongs to the next cell, even when adding the orbit radius rounds up to it.
  const exclusiveMargin = Number.EPSILON * upper
  return Scalar.clamp(position, lower + MAX_ORBIT_LIGHT_YEARS, upper - MAX_ORBIT_LIGHT_YEARS - exclusiveMargin)
}

export function systemTopologyGenerator(origin: XY, rng: Rng): SystemTopology {
  const star = starTopologyGenerator({ x: fitOrbitInCell(origin.x), y: fitOrbitInCell(origin.y) })
  const nbPlanets = rng.int(PLANETS_RANGE)
  const orbits = rng.draw(POSSIBLE_ORBITS_AU, nbPlanets).drawn

  return {
    star,
    planets: orbits.map((orbit) => planetTopologyGenerator(star, orbit, rng)),
  }
}
