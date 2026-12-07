import type { PlayerView } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import { InventoryRules, type InventoryChoices, type InventorySelection } from "shared/domain/orders/inventoryRules.ts"
import type { Reservations } from "shared/domain/orders/orderRules.ts"

export function inventoryChoices(view: PlayerView, selection: InventorySelection): InventoryChoices {
  Assert.isTrue(view.turn !== null)
  const rules = new InventoryRules({
    turn: view.turn,
    playerId: view.player.id,
    items: [...view.warehouses.colonies.flatMap((warehouse) => warehouse.items), ...view.ships.flatMap((ship) => ship.cargo)],
    ships: view.ships,
    buildings: view.buildings,
    planets: view.galaxy.systems.flatMap((system) => system.planets.filter((planet) => planet.observation === "current")),
  })
  const reservations: Reservations[] = [
    ...view.ships.filter((ship) => ship.order !== null).map((ship) => ({ cost: 0, shipId: ship.id })),
    ...view.claimOrders.map((order) => ({ cost: 0, shipId: order.shipId })),
    ...[...view.loadOrders, ...view.unloadOrders].map((order) => ({ cost: 0, shipId: order.shipId, itemIds: order.itemIds })),
    ...view.refineOrders.map((order) => ({ cost: 0, buildingId: order.refineryId, itemIds: order.itemIds })),
    ...view.releaseOrders.map((order) => ({ cost: 0, itemIds: order.itemIds })),
  ]
  return rules.choices(selection, reservations)
}
