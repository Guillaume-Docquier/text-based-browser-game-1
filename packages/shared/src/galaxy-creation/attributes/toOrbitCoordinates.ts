import type { Integer } from "@guillaume-docquier/tools-ts/schemas"
import type { OrbitCoordinates } from "#shared/domain/world/planets/OrbitCoordinates.ts"

export function toOrbitCoordinates(orbitDistanceAU: Integer): OrbitCoordinates {
  return orbitDistanceAU.toString().padStart(2, "0")
}
