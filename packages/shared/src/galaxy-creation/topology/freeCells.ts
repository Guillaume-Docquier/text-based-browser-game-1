import type { XY } from "@guillaume-docquier/tools-ts"
import { toStarCoordinates } from "#shared/galaxy-creation/attributes/toStarCoordinates.ts"
import type { GalaxyTopology } from "./galaxyTopologyGenerator.ts"

function cellCenters(size: number, origin: number, reach: number): number[] {
  const first = Math.max(0, Math.floor(origin - reach))
  const end = Math.min(Math.floor(size), Math.ceil(origin + reach))
  return Array.from({ length: end - first }, (_, i) => first + i + 0.5)
}

export function freeCells(galaxy: GalaxyTopology, center: XY, reach: number): XY[] {
  const occupied = new Set(galaxy.systems.map(({ star }) => toStarCoordinates(star)))
  const rows = cellCenters(galaxy.height, center.y, reach)
  return cellCenters(galaxy.width, center.x, reach)
    .flatMap((x) => rows.map((y) => ({ x, y })))
    .filter((point) => !occupied.has(toStarCoordinates(point)))
}

export function nearestStarDistance(point: XY, galaxy: GalaxyTopology): number {
  if (galaxy.systems.length === 0) {
    return 0
  }
  return Math.sqrt(
    galaxy.systems.reduce((nearest, { star }) => Math.min(nearest, (star.x - point.x) ** 2 + (star.y - point.y) ** 2), Infinity),
  )
}
