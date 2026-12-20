import type { PlayerView } from "@api-types"
import type { XY } from "@guillaume-docquier/tools-ts"
import { PlanetRules } from "shared/game-rules/planets/PlanetRules.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"

export type ScanSource = XY & { id: string; range: number }

export function scanSources({ player, galaxy, ships }: PlayerView): ScanSource[] {
  const sources: ScanSource[] = []
  function addSource({ id, x, y }: XY & { id: string }, range: number): void {
    if (range > 0) {
      sources.push({ id, x, y, range })
    }
  }

  for (const { planets } of galaxy.systems) {
    for (const planet of planets) {
      if (planet.state === ObservationState.VISIBLE) {
        addSource(planet, PlanetRules.scanRange(player.id, planet))
      }
    }
  }
  for (const ship of ships) {
    addSource(ship, ShipRules.scanRange(player.id, ship))
  }
  return sources
}
