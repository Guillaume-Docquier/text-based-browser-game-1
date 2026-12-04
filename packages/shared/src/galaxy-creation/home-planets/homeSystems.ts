import { Assert, Range, type Rng, type XY } from "@guillaume-docquier/tools-ts"
import { toStarCoordinates } from "#shared/galaxy-creation/attributes/toStarCoordinates.ts"
import type { GalaxyTopology } from "#shared/galaxy-creation/topology/galaxyTopologyGenerator.ts"
import { systemTopologyGenerator } from "#shared/galaxy-creation/topology/systemTopologyGenerator.ts"

const MIN_DISTANCE = 10
const MAX_DISTANCE = 15
const TARGET_DISTANCE = Range.float({ min: MIN_DISTANCE, max: MAX_DISTANCE })

function radius(point: XY, galaxy: GalaxyTopology): number {
  return Math.hypot(point.x - galaxy.width / 2, point.y - galaxy.height / 2)
}

export function isHomeDistance(point: XY, galaxy: GalaxyTopology): boolean {
  const distance = radius(point, galaxy)
  return distance >= MIN_DISTANCE && distance <= MAX_DISTANCE
}

export function addMissingHomeSystems(galaxy: GalaxyTopology, count: number, rng: Rng): GalaxyTopology {
  const missing = count - galaxy.systems.filter(({ star }) => isHomeDistance(star, galaxy)).length
  if (missing <= 0) {
    return galaxy
  }

  const candidates = rng.shuffle(freeCells(galaxy)).map((point) => ({
    point,
    radius: radius(point, galaxy),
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

function cellCenters(size: number): number[] {
  const first = Math.max(0, Math.floor(size / 2 - MAX_DISTANCE))
  const end = Math.min(Math.floor(size), Math.ceil(size / 2 + MAX_DISTANCE))
  return Array.from({ length: end - first }, (_, i) => first + i + 0.5)
}

function freeCells(galaxy: GalaxyTopology): XY[] {
  const occupied = new Set(galaxy.systems.map(({ star }) => toStarCoordinates(star)))
  const rows = cellCenters(galaxy.height)
  return cellCenters(galaxy.width)
    .flatMap((x) => rows.map((y) => ({ x, y })))
    .filter((point) => isHomeDistance(point, galaxy) && !occupied.has(toStarCoordinates(point)))
}

function nearestStarDistance(point: XY, galaxy: GalaxyTopology): number {
  if (galaxy.systems.length === 0) {
    return 0
  }
  return Math.sqrt(
    galaxy.systems.reduce((nearest, { star }) => Math.min(nearest, (star.x - point.x) ** 2 + (star.y - point.y) ** 2), Infinity),
  )
}
