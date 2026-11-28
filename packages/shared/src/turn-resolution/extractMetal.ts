import { branded } from "@guillaume-docquier/tools-ts"
import { ItemType, type Metal, type ItemId, type Pile } from "#shared/domain/world/Item.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { TurnState } from "./TurnState.ts"

type MetalBatch = { planetId: PlanetId; remainingMetalDeposit: number; items: Array<Metal & { pile: Pile }> }

export function extractMetal({ mines, planets, turn }: Pick<TurnState, "mines" | "planets" | "turn">): MetalBatch[] {
  const minesByPlanet = Map.groupBy(mines, (mine) => mine.planetId)
  const batches: MetalBatch[] = []
  for (const planet of planets) {
    const local = minesByPlanet.get(planet.id)
    if (local === undefined || planet.ownerPlayerId === null) {
      continue
    }
    let remaining = planet.remainingMetalDeposit
    const items: MetalBatch["items"] = []
    for (const { site, pile } of local.toSorted((a, b) => a.site - b.site)) {
      const amount = Math.min(remaining, planet.metalProduction)
      for (let unit = 1; unit <= amount; unit++) {
        items.push({
          id: branded<ItemId>(`M-${planet.id}-${site + 1}-${turn}-${unit}`),
          type: ItemType.METAL,
          mass: 1,
          producerPlayerId: planet.ownerPlayerId,
          producedTurn: turn,
          originPlanetId: planet.id,
          originSite: site,
          haulHistory: [],
          pile,
        })
      }
      remaining -= amount
    }
    if (items.length > 0) {
      batches.push({ planetId: planet.id, remainingMetalDeposit: remaining, items })
    }
  }
  return batches
}
