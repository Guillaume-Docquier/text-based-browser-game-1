import { Assert, Range, type Rng, type XY } from "@guillaume-docquier/tools-ts"
import { freeCells, nearestStarDistance } from "#shared/galaxy-creation/topology/freeCells.ts"
import type { GalaxyTopology } from "#shared/galaxy-creation/topology/galaxyTopologyGenerator.ts"
import { systemTopologyGenerator } from "#shared/galaxy-creation/topology/systemTopologyGenerator.ts"
import { isHomeDistance, MAX_DISTANCE, MIN_DISTANCE, radius } from "./homeDistance.ts"

const TARGET_DISTANCE = Range.float({ min: MIN_DISTANCE, max: MAX_DISTANCE })

export function addMissingHomeSystems(galaxy: GalaxyTopology, center: XY, count: number, rng: Rng): GalaxyTopology {
  if (count === 0) {
    return galaxy
  }
  const missing = count - galaxy.systems.filter(({ star }) => isHomeDistance(star, center)).length
  if (missing <= 0) {
    return galaxy
  }

  const candidates = rng.shuffle(freeCells(galaxy, center, MAX_DISTANCE).filter((point) => isHomeDistance(point, center))).map((point) => ({
    point,
    radius: radius(point, center),
    proximity: nearestStarDistance(point, galaxy),
  }))
  Assert.isTrue(candidates.length >= missing)
  const systems = [...galaxy.systems]
  for (let i = 0; i < missing; i++) {
    const target = rng.float(TARGET_DISTANCE)
    const score = (cell: (typeof candidates)[number]): number => cell.proximity + Math.abs(cell.radius - target)
    const best = candidates.reduce((a, b) => (score(a) <= score(b) ? a : b))
    candidates.splice(candidates.indexOf(best), 1)
    systems.push(systemTopologyGenerator(best.point, rng))
  }
  return { ...galaxy, systems }
}
