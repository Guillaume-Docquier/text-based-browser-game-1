import type { XY } from "@guillaume-docquier/tools-ts"
import { GalaxyCreationSettings } from "#shared/galaxy-creation/GalaxyCreationSettings.ts"
import { SvgRenderer } from "./SvgRenderer.ts"

export function galaxyDensity(stars: readonly XY[], size: number): string {
  const sectorWidth = GalaxyCreationSettings.REGION_SIZE_LIGHT_YEARS
  const columns = Math.ceil(size / sectorWidth)
  const first = Math.max(0, Math.floor(columns / 2) - 2)
  const end = Math.min(columns, first + 4)
  const isInner = (index: number): boolean => index >= first && index < end
  const occupied = new Set<number>()
  let inner = 0
  for (const star of stars) {
    const column = Math.floor(star.x / sectorWidth)
    const row = Math.floor(star.y / sectorWidth)
    occupied.add(row * columns + column)
    if (isInner(column) && isInner(row)) {
      inner++
    }
  }
  const innerCells = (Math.min(Math.ceil(size), end * sectorWidth) - first * sectorWidth) ** 2
  const outerCells = Math.ceil(size) ** 2 - innerCells
  return `${percent(occupied.size, columns ** 2)}% coverage | ${percent(inner, innerCells)}% inner density | ${percent(stars.length - inner, outerCells)}% outer density`
}

function percent(count: number, total: number): string {
  return SvgRenderer.formatNumber(total === 0 ? 0 : (100 * count) / total, 2)
}
