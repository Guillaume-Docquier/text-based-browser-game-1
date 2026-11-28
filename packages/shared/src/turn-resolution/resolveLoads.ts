import { Assert, Range, type Rng } from "@guillaume-docquier/tools-ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import { accessiblePile, canLoadAt } from "#shared/domain/world/ships/LoadOrder.ts"
import type { ShipId } from "#shared/domain/world/ships/Ship.ts"
import type { TurnState } from "./TurnState.ts"

export function resolveLoads(state: TurnState, rng: Rng): Array<{ itemId: ItemId; shipId: ShipId }> {
  const owners = new Map(state.planets.map((p) => [p.id, p.ownerPlayerId]))
  const ships = new Map(state.loadShips.map((s) => [s.id, s]))
  const items = new Map(state.loadItems.map((i) => [i.id, i]))
  const occupied = new Set([...state.shipMoves, ...state.claims].map((o) => o.shipId))
  const remaining = new Map(state.loadShips.map((s) => [s.id, s.freeSlots]))
  const requests = new Map<ItemId, Set<ShipId>>()
  for (const order of state.loadOrders) {
    const ship = ships.get(order.shipId),
      owner = owners.get(order.planetId)
    if (!canLoadAt(ship, order.playerId, order.planetId, owner) || occupied.has(order.shipId)) {
      continue
    }
    for (const selected of order.items) {
      const item = items.get(selected.id)
      if (
        item === undefined ||
        item.planetId !== order.planetId ||
        item.producedTurn >= state.turn ||
        item.pile !== selected.pile ||
        !accessiblePile(item.pile, owner === order.playerId)
      ) {
        continue
      }
      const candidates = requests.get(item.id) ?? new Set<ShipId>()
      candidates.add(order.shipId)
      requests.set(item.id, candidates)
    }
  }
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
