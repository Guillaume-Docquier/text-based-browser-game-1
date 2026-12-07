import type { GameDetails, PlayerView } from "@api-types"
import type { ItemId } from "shared/domain/world/Item.ts"
import type { ItemLocation, LocatedItem } from "shared/domain/world/warehouse.ts"
import { projectedEffects, type PlayerPlanning } from "./planPlayerView.ts"
import { usePlayGameContext } from "./PlayContext.tsx"

type ItemChange = { status: "Draft" | "Planned"; description: string; incoming?: boolean }
export type InventoryRow = { item: LocatedItem; change?: ItemChange; available?: boolean }
export type InventoryProjection = (location: ItemLocation) => InventoryRow[]

export function useInventoryProjection(): InventoryProjection {
  const { playerView, planning, privatePlanning, gameDetails } = usePlayGameContext()
  return projectInventory(playerView, privatePlanning === undefined ? undefined : planning, gameDetails.players)
}

export function projectInventory(
  view: PlayerView,
  planning: PlayerPlanning | undefined,
  players: GameDetails["players"],
): InventoryProjection {
  const warehouses = new Map(view.warehouses.colonies.map(({ planetId, items }) => [planetId, items]))
  const cargo = new Map(view.ships.map((ship) => [ship.id, ship.cargo]))
  const planets = new Map(view.galaxy.systems.flatMap(({ planets }) => planets.map((planet) => [planet.id, planet.name] as const)))
  const changes = new Map<ItemId, ItemChange>()
  const incoming = new Map<string, InventoryRow[]>()
  const itemsAt = (location: ItemLocation): readonly LocatedItem[] => {
    switch (location.kind) {
      case "warehouse":
        return warehouses.get(location.planetId) ?? []
      case "cargo":
        return cargo.get(location.shipId) ?? []
      case "sun":
        return view.warehouses.sun.items
    }
  }
  const locationName = (location: ItemLocation): string => {
    switch (location.kind) {
      case "warehouse":
        return (planets.get(location.planetId) ?? location.planetId) + " warehouse"
      case "cargo":
        return location.shipId
      case "sun":
        return "the Sun"
    }
  }
  function addIncoming(item: LocatedItem, change: ItemChange): void {
    const key = locationKey(item.location)
    const rows = incoming.get(key) ?? []
    rows.push({ item, change: { ...change, incoming: true } })
    incoming.set(key, rows)
  }
  for (const { effect, action, status } of projectedEffects(planning?.turnPlan, planning?.draft)) {
    if (effect.type === "refineItems") {
      const hex = effect.item.originSite + 1
      for (const id of effect.itemIds) {
        changes.set(id, { status, description: "Committed to refining at Hex " + hex })
      }
      addIncoming(effect.item, { status, description: "Incoming alloy from refining at Hex " + hex })
    } else if (effect.type === "transferItem") {
      if (action === "release") {
        changes.set(effect.itemId, { status, description: "Committed to release · Becomes public" })
        continue
      }
      const item = itemsAt(effect.from).find((entry) => entry.id === effect.itemId)
      if (item === undefined) {
        continue
      }
      const claim = effect.claim === undefined ? "" : " · If pickup succeeds"
      const ownership = effect.to.kind === "sun" ? "" : " · On arrival · " + ownerLabel(effect.ownerPlayerId, players)
      changes.set(item.id, { status, description: "Outgoing " + action + " to " + locationName(effect.to) + claim + ownership })
      addIncoming(
        { ...item, location: effect.to, ownerPlayerId: effect.ownerPlayerId },
        {
          status,
          description: "Incoming " + action + " from " + locationName(effect.from) + claim,
        },
      )
    }
  }
  const partial = planning?.draftRefiningInputs
  const refinery = view.buildings.find((building) => building.id === partial?.buildingId)
  if (partial !== undefined && refinery !== undefined) {
    for (const id of partial.itemIds) {
      changes.set(id, { status: "Draft", description: "Committed to refining at Hex " + (refinery.site + 1) })
    }
  }
  return (location) => {
    const eligible = availableItems(view, planning, location)
    return [
      ...itemsAt(location).map((item) => ({ item, change: changes.get(item.id), available: eligible?.has(item.id) })),
      ...(incoming.get(locationKey(location)) ?? []),
    ]
  }
}

function availableItems(view: PlayerView, planning: PlayerPlanning | undefined, location: ItemLocation): Set<ItemId> | undefined {
  if (planning?.turnPlan === undefined || view.ending !== null || location.kind === "sun") {
    return undefined
  }
  if (location.kind === "cargo") {
    return new Set(planning.inventoryChoices({ type: "unload", shipId: location.shipId }).itemIds)
  }
  const { planetId } = location
  return new Set([
    ...planning.inventoryChoices({ type: "release", planetId }).itemIds,
    ...view.ships
      .filter((ship) => ship.planetId === planetId)
      .flatMap((ship) => planning.inventoryChoices({ type: "load", shipId: ship.id }).itemIds),
    ...view.buildings
      .filter((building) => building.planetId === planetId)
      .flatMap((building) => planning.inventoryChoices({ type: "refining", buildingId: building.id }).itemIds),
  ])
}

function locationKey(location: ItemLocation): string {
  switch (location.kind) {
    case "warehouse":
      return "warehouse:" + location.planetId
    case "cargo":
      return "cargo:" + location.shipId
    case "sun":
      return "sun"
  }
}

export function ownerLabel(owner: LocatedItem["ownerPlayerId"], players: GameDetails["players"]): string {
  return owner === null ? "Public" : "Owner · " + (players.find((player) => player.id === owner)?.alias ?? owner)
}
