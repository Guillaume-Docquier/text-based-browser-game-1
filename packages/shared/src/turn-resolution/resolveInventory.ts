import { Assert, Range, Result, type Rng } from "@guillaume-docquier/tools-ts"
import { InventoryRules } from "#shared/domain/orders/inventoryRules.ts"
import { reservationConflict, type Reservations } from "#shared/domain/orders/orderRules.ts"
import { BUILDING_DEFINITIONS } from "#shared/domain/world/buildings/buildingDefinitions.ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import type { InventoryEffect, ItemTransfer } from "#shared/domain/world/warehouse.ts"
import type { TurnState } from "./TurnState.ts"

export function resolveInventory(state: TurnState, rng: Rng, definitions = BUILDING_DEFINITIONS): InventoryEffect[] {
  const certain: InventoryEffect[] = []
  const claims = new Map<ItemId, ItemTransfer[]>()
  const busy = new Set([...state.shipMoves, ...state.claims].map((order) => order.shipId))
  for (const player of state.players.toSorted((a, b) => a.id.localeCompare(b.id))) {
    const orders = state.logistics.orders.filter(
      (order) => order.gameId === state.gameId && order.turn === state.turn && order.playerId === player.id,
    )
    if (orders.length === 0) {
      continue
    }
    const rules = new InventoryRules({ ...state.logistics, planets: state.planets, turn: state.turn, playerId: player.id }, definitions)
    const reserved: Reservations[] = []
    for (const { payload } of orders.toSorted((a, b) => a.id.localeCompare(b.id))) {
      if (payload.type !== "load" && payload.type !== "unload" && payload.type !== "refining" && payload.type !== "release") {
        continue
      }
      if ("shipId" in payload && busy.has(payload.shipId)) {
        continue
      }
      const result = rules.evaluate(payload)
      if (Result.isFailure(result)) {
        continue
      }
      const { effects, reservations } = result.value
      if (reservationConflict(reservations, reserved) !== undefined) {
        continue
      }
      reserved.push(reservations)
      for (const effect of effects) {
        if (effect.type === "transferItem" && effect.claim !== undefined) {
          const contenders = claims.get(effect.itemId) ?? []
          contenders.push(effect)
          claims.set(effect.itemId, contenders)
        } else {
          certain.push(effect)
        }
      }
    }
  }
  for (const id of Array.from(claims.keys()).sort()) {
    const contenders = claims.get(id)
    Assert.isDefined(contenders)
    const sorted = contenders.toSorted((a, b) => {
      Assert.isTrue(a.to.kind === "cargo" && b.to.kind === "cargo")
      return a.to.shipId.localeCompare(b.to.shipId)
    })
    const winner = sorted.length === 1 ? sorted[0] : sorted[rng.int(Range.integer({ min: 0, max: sorted.length - 1 }))]
    Assert.isDefined(winner)
    certain.push(winner)
  }
  return certain
}
