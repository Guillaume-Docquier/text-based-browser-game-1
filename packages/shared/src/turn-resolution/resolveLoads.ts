import { Assert, Range, type Rng } from "@guillaume-docquier/tools-ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import { accessiblePile, canLoadAt } from "#shared/domain/world/ships/LoadOrder.ts"
import type { ShipId } from "#shared/domain/world/ships/Ship.ts"
import type { TurnState } from "./TurnState.ts"

type LoadRequests = Map<ItemId, Set<ShipId>>
type Load = TurnState["loadOrders"][number]
type Selected = Load["items"][number]

function matchesSource(item: TurnState["loadItems"][number] | undefined, selected: Selected, order: Load, turn: number): boolean {
  return item?.planetId === order.planetId && item.producedTurn < turn && item.pile === selected.pile
}

function collectRequests(state: TurnState): LoadRequests {
  const owners = new Map(state.planets.map((p) => [p.id, p.ownerPlayerId]))
  const ships = new Map(state.loadShips.map((s) => [s.id, s]))
  const items = new Map(state.loadItems.map((i) => [i.id, i]))
  const occupied = new Set([...state.shipMoves, ...state.claims].map((o) => o.shipId))
  const requests: LoadRequests = new Map()
  for (const order of state.loadOrders) {
    const owner = owners.get(order.planetId)
    if (occupied.has(order.shipId) || !canLoadAt(ships.get(order.shipId), order.playerId, order.planetId, owner)) {
      continue
    }
    const eligible = order.items.filter(
      (selected) =>
        accessiblePile(selected.pile, owner === order.playerId) && matchesSource(items.get(selected.id), selected, order, state.turn),
    )
    for (const { id } of eligible) {
      const candidates = requests.get(id) ?? new Set<ShipId>()
      candidates.add(order.shipId)
      requests.set(id, candidates)
    }
  }
  return requests
}

export function resolveLoads(state: TurnState, rng: Rng): Array<{ itemId: ItemId; shipId: ShipId }> {
  const remaining = new Map(state.loadShips.map((s) => [s.id, s.freeSlots]))
  const requests = collectRequests(state)
  const awards: Array<{ itemId: ItemId; shipId: ShipId }> = []
  for (const itemId of Array.from(requests.keys()).sort()) {
    const candidates = requests.get(itemId)
    Assert.isDefined(candidates)
    const eligible = Array.from(candidates)
      .filter((id) => (remaining.get(id) ?? 0) > 0)
      .sort()
    if (eligible.length === 0) {
      continue
    }
    const winner = eligible.length === 1 ? eligible[0] : eligible[rng.int(Range.integer({ min: 0, max: eligible.length - 1 }))]
    Assert.isDefined(winner)
    const slots = remaining.get(winner)
    Assert.isDefined(slots)
    remaining.set(winner, slots - 1)
    awards.push({ itemId, shipId: winner })
  }
  return awards
}
