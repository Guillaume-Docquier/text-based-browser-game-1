import type { PlayerView } from "@api-types"
import type { XY } from "@guillaume-docquier/tools-ts"
import { PlanetRules } from "shared/game-rules/planets/PlanetRules.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"

export type ScanSource = XY & { id: string; range: number }

export function scanSources({ player, galaxy, ships }: PlayerView): ScanSource[] {
  const sources: ScanSource[] = []
  for (const { planets } of galaxy.systems) {
    for (const planet of planets) {
      if (planet.state !== ObservationState.VISIBLE) {
        continue
      }
      const range = PlanetRules.scanRange(player.id, planet)
      if (range > 0) {
        sources.push({ id: planet.id, x: planet.x, y: planet.y, range })
      }
    }
  }
  for (const ship of ships) {
    const range = ShipRules.scanRange(player.id, ship)
    if (range > 0) {
      sources.push({ id: ship.id, x: ship.x, y: ship.y, range })
    }
  }
  return sources
}
