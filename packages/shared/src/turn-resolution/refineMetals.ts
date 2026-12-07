import { branded } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { canRefine } from "#shared/domain/world/buildings/RefineOrder.ts"
import type { ItemId, Metal, Pile } from "#shared/domain/world/Item.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { ALLOY_RECIPE } from "#shared/domain/world/refiningRecipe.ts"
import type { TurnState } from "./TurnState.ts"
type Alloy = { id: ItemId; planetId: PlanetId; site: number; refinerPlayerId: PlayerId; pile: Pile; components: Metal[] }
export function refineMetals(state: TurnState): Alloy[] {
  const owners = new Map(state.planets.map((p) => [p.id, p.ownerPlayerId]))
  const committed = new Set([
    ...state.releaseOrders.flatMap((o) => o.itemIds),
    ...state.loadOrders.flatMap((o) => o.items.map((i) => i.id)),
  ])
  const used = new Set<string>(),
    alloys: Alloy[] = []
  for (const { order, refinery, inputs } of state.refining) {
    const items = new Map(inputs.map((i) => [i.id, i]))
    if (
      refinery === undefined ||
      used.has(refinery.id) ||
      !canRefine(order, refinery, { owner: owners.get(order.planetId), turn: state.turn, items, committed })
    ) {
      continue
    }
    const components = Array.from(items.values())
      .filter((item) => item.type === ALLOY_RECIPE.input)
      .filter((item) => order.itemIds.includes(item.id))
      .toSorted((a, b) => a.id.localeCompare(b.id))
      .map((item) => {
        return {
          id: item.id,
          type: item.type,
          mass: item.mass,
          originPlanetId: item.originPlanetId,
          originSite: item.originSite,
          producerPlayerId: item.producerPlayerId,
          producedTurn: item.producedTurn,
          haulHistory: item.haulHistory,
        }
      })
    for (const id of order.itemIds) {
      committed.add(id)
    }
    used.add(refinery.id)
    alloys.push({
      id: branded<ItemId>(`A-${order.planetId}-${refinery.site + 1}-${state.turn}`),
      site: refinery.site,
      planetId: order.planetId,
      refinerPlayerId: order.playerId,
      pile: order.pile,
      components,
    })
  }
  return alloys
}
