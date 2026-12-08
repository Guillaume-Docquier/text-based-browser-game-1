import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"

export type SurfaceHex = { readonly site: number; readonly q: number; readonly r: number }

export function isFreeSite(
  planetId: PlanetId,
  area: number,
  site: number,
  buildings: ReadonlyArray<Pick<Building, "planetId" | "site">>,
): boolean {
  return (
    Number.isInteger(site) &&
    site >= 0 &&
    site < area &&
    !buildings.some((building) => building.planetId === planetId && building.site === site)
  )
}

const CLOCKWISE_STEPS = [
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
  [1, 0],
  [0, 1],
] as const

function* ring(radius: number): Generator<Pick<SurfaceHex, "q" | "r">> {
  let q = radius,
    r = 0
  for (const [dq, dr] of CLOCKWISE_STEPS) {
    for (let step = 0; step < radius; step++) {
      yield { q, r }
      q += dq
      r += dr
    }
  }
}

export function planetSurface(area: number): SurfaceHex[] {
  if (area <= 0) {
    return []
  }

  const hexes: SurfaceHex[] = [{ site: 0, q: 0, r: 0 }]
  for (let radius = 1; hexes.length < area; radius++) {
    for (const position of ring(radius)) {
      hexes.push({ site: hexes.length, ...position })
      if (hexes.length === area) {
        return hexes
      }
    }
  }
  return hexes
}
