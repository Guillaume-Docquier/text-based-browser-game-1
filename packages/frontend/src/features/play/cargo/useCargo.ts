import type { ShipView, ResourceView } from "@api-types"
import type { Order } from "shared/domain/orders/Order.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { PlanetRules } from "shared/game-rules/planets/PlanetRules.ts"
import { planInventory, type InventoryPlan } from "shared/game-rules/resources/InventoryRules.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import type { Destination } from "../ships/destinations.ts"
import { useStations, type StationEntry } from "../ships/stationedShips.ts"

export type CargoInventory = {
  ref: InventoryRef
  name: string
  entry?: StationEntry
  plan: InventoryPlan
  capacity: number
}

function shipPlan(ship: ShipView, inventory: readonly ResourceView[], orders: readonly Order[]): InventoryPlan {
  return planInventory(InventoryRef.ship({ shipId: ship.id }), ShipTraits[ship.type].cargoSlots, inventory, orders)
}

export function useCargo(ship: ShipView): InventoryPlan {
  const { worldView, committedOrders } = usePlayGameContext()
  const planning = ship.ownerPlayerId === worldView.player.id && ship.navigation.type === NavigationStateType.STATIONED
  return shipPlan(ship, worldView.inventory, planning ? (committedOrders ?? []) : [])
}

export function useInventories(planetId: PlanetId): CargoInventory[] {
  const { worldView, committedOrders = [] } = usePlayGameContext()
  const stations = useStations()
  const planet = stations.bodies.get(planetId)?.body
  const inventories: CargoInventory[] = []
  if (planet !== undefined && "ownerPlayerId" in planet && planet.ownerPlayerId === worldView.player.id) {
    const ref = InventoryRef.planet({ planetId })
    inventories.push({
      ref,
      name: "Warehouse",
      capacity: PlanetRules.cargoSlots,
      plan: planInventory(ref, PlanetRules.cargoSlots, worldView.inventory, committedOrders),
    })
  }
  const ships = stations.planets.get(planetId) ?? []
  for (const entry of ships) {
    if (!entry.own || ShipTraits[entry.ship.type].cargoSlots === 0) {
      continue
    }
    const { ship } = entry
    inventories.push({
      entry,
      ref: InventoryRef.ship({ shipId: ship.id }),
      name: inventoryName(entry, ships),
      capacity: ShipTraits[ship.type].cargoSlots,
      plan: shipPlan(ship, worldView.inventory, committedOrders),
    })
  }
  return inventories
}

export function inventoryName(entry: StationEntry, ships: readonly StationEntry[]): string {
  const matching = ships.filter((other) => other.ship.ownerPlayerId === entry.ship.ownerPlayerId && other.ship.type === entry.ship.type)
  const index = matching.findIndex((other) => other.ship.id === entry.ship.id)
  return matching.length < 2 ? entry.name : `${entry.name} ${String(index + 1).padStart(2, "0")}`
}

export function travelTurns(ship: ShipView, destination: Destination | undefined, cargo: readonly ResourceView[]): number | undefined {
  if (destination === undefined) {
    return undefined
  }
  const distance = Math.hypot(destination.body.x - ship.x, destination.body.y - ship.y)
  return ShipRules.tripTurns({ distance, speed: ShipRules.shipSpeed(ship, cargo) })
}

export function formatTurns(turns: number): string {
  return `${turns} ${turns === 1 ? "turn" : "turns"}`
}
