import type { ShipView, ResourceView } from "@api-types"
import { InventoryRefType } from "shared/domain/world/InventoryRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { knownPlanet, type Destination } from "../ships/destinations.ts"
import { useStations, type StationEntry } from "../ships/stationedShips.ts"
import { planInventory, type InventoryPlan } from "./InventoryPlan.ts"

export type CargoInventory = InventoryPlan & {
  name: string
  entry?: StationEntry
}

export function useCargo(ship: ShipView): InventoryPlan {
  const { worldView, committedOrders } = usePlayGameContext()
  const planning = ship.ownerPlayerId === worldView.player.id && ship.navigation.type === NavigationStateType.STATIONED
  return planInventory({ type: InventoryRefType.SHIP, ship }, worldView.inventory, planning ? (committedOrders ?? []) : [])
}

export function useInventories(planetId: PlanetId): CargoInventory[] {
  const { worldView, committedOrders = [] } = usePlayGameContext()
  const stations = useStations()
  const planet = knownPlanet(stations.bodies.get(planetId))
  const inventories: CargoInventory[] = []
  if (planet?.ownerPlayerId === worldView.player.id) {
    inventories.push({
      ...planInventory({ type: InventoryRefType.PLANET, planetId }, worldView.inventory, committedOrders),
      name: "Warehouse",
    })
  }
  const ships = stations.planets.get(planetId) ?? []
  for (const entry of ships) {
    if (!entry.own || ShipTraits[entry.ship.type].cargoSlots === 0) {
      continue
    }
    inventories.push({
      ...planInventory({ type: InventoryRefType.SHIP, ship: entry.ship }, worldView.inventory, committedOrders),
      entry,
      name: inventoryName(entry, ships),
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
