import type { XY } from "@guillaume-docquier/tools-ts"
import { toOrbitCoordinates } from "#shared/galaxy-creation/attributes/toOrbitCoordinates.ts"
import { GalaxyCreationSettings } from "#shared/galaxy-creation/GalaxyCreationSettings.ts"

export function toBodyCoordinates({ x, y }: XY, orbitDistanceAU: number): string {
  const row = Math.floor(y)
  const column = Math.floor(x)
  const regionRow = Math.floor(row / GalaxyCreationSettings.REGION_SIZE_LIGHT_YEARS)
  const regionColumn = Math.floor(column / GalaxyCreationSettings.REGION_SIZE_LIGHT_YEARS)
  const starRow = row % GalaxyCreationSettings.REGION_SIZE_LIGHT_YEARS
  const starColumn = column % GalaxyCreationSettings.REGION_SIZE_LIGHT_YEARS

  return `${regionRow}${regionColumn}:${starRow}${starColumn}:${toOrbitCoordinates(orbitDistanceAU)}`
}
