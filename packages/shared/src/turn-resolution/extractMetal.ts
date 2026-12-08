import { branded } from "@guillaume-docquier/tools-ts"
import { ItemType, type ItemId } from "#shared/domain/world/Item.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { LocatedItem } from "#shared/domain/world/warehouse.ts"
import type { BuildingDefinitions } from "#shared/game-rules/buildingDefinitions.ts"
import { outputOwner } from "#shared/game-rules/inventoryEffects.ts"
import type { TurnState } from "./TurnState.ts"

type MetalBatch = { planetId: PlanetId; remainingMetalDeposit: number; items: Array<Extract<LocatedItem, { type: "METAL" }>> }

export function extractMetal(
  { buildings, settings, planets, turn }: Pick<TurnState, "buildings" | "settings" | "planets" | "turn">,
  definitions: BuildingDefinitions,
): MetalBatch[] {
  const mines = buildings.filter((building) => definitions[building.type].extractsMetal)
  const outputs = new Map(settings.mineOutputs.map((setting) => [setting.mineId, setting.output]))
  const minesByPlanet = Map.groupBy(mines, (mine) => mine.planetId)
  const batches: MetalBatch[] = []
  for (const planet of planets.toSorted((a, b) => a.id.localeCompare(b.id))) {
    const local = minesByPlanet.get(planet.id)
    if (local === undefined || planet.ownerPlayerId === null) {
      continue
    }
    let remaining = planet.remainingMetalDeposit
    const items: MetalBatch["items"] = []
    for (const { site, id } of local.toSorted((a, b) => a.site - b.site)) {
      const output = outputs.get(id) ?? "owner"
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
          location: { kind: "warehouse", planetId: planet.id },
          ownerPlayerId: outputOwner(output, planet.ownerPlayerId),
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
