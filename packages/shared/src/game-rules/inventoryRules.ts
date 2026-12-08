import { branded, Result } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { MetalSchema, type ItemId } from "#shared/domain/world/Item.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { ShipId } from "#shared/domain/world/ships/Ship.ts"
import { SUN_ID } from "#shared/domain/world/Sol.ts"
import type { ItemLocation, LocatedItem, OutputOwnership } from "#shared/domain/world/warehouse.ts"
import { BUILDING_DEFINITIONS, type BuildingDefinitions } from "./buildingDefinitions.ts"
import { outputOwner, type InventoryEffect, type ItemTransfer } from "./inventoryEffects.ts"
import type { Order } from "./Order.ts"
import type { OrderFacts, Reservations } from "./orderRules.ts"
import { SHIP_TEMPLATES } from "./shipDefinitions.ts"

export type InventoryOrder = Extract<Order, { type: "load" | "unload" | "release" | "refining" }>
type PartialItems<T> = T extends InventoryOrder
  ? Omit<T, "itemIds" | "output"> & { itemIds?: readonly ItemId[]; output?: OutputOwnership }
  : never
export type InventorySelection = PartialItems<InventoryOrder>
export type InventoryChoices = {
  itemIds: ItemId[]
  selectedItemIds: ItemId[]
  limit: number
  outputs: readonly OutputOwnership[]
}
export type InventoryProblem = "INVENTORY_UNAVAILABLE" | "ITEM_UNAVAILABLE" | "ITEM_COUNT" | "OUTPUT_UNAVAILABLE" | "ITEM_RESERVED"

type Offer = {
  items: readonly LocatedItem[]
  minimum: number
  limit: number
  outputs: readonly OutputOwnership[]
  complete: (items: LocatedItem[], output: OutputOwnership) => InventoryEffect[]
}
function emptyChoices(): InventoryChoices {
  return { itemIds: [], selectedItemIds: [], limit: 0, outputs: [] }
}

export type InventoryFacts = Pick<OrderFacts, "items" | "ships" | "buildings" | "turn" | "playerId"> & {
  planets: ReadonlyArray<Pick<OrderFacts["planets"][number], "id" | "ownerPlayerId">>
}

export class InventoryRules {
  private readonly facts: InventoryFacts
  private readonly definitions: BuildingDefinitions
  private readonly itemsByLocation: ReadonlyMap<string, LocatedItem[]>

  public constructor(facts: InventoryFacts, definitions = BUILDING_DEFINITIONS) {
    this.facts = facts
    this.definitions = definitions
    this.itemsByLocation = Map.groupBy(facts.items, (item) => locationKey(item.location))
  }

  public cargoMasses(shipId: ShipId): number[] {
    return this.itemsAt({ kind: "cargo", shipId }).map((item) => item.mass)
  }

  public choices(selection: InventorySelection, reserved: readonly Reservations[]): InventoryChoices {
    if (
      reserved.some(
        (entry) =>
          ("shipId" in selection && entry.shipId === selection.shipId) ||
          ("buildingId" in selection && entry.buildingId === selection.buildingId),
      )
    ) {
      return emptyChoices()
    }
    const offer = this.offer(selection)
    if (offer === undefined) {
      return emptyChoices()
    }
    const committed = new Set(reserved.flatMap((entry) => entry.itemIds ?? []))
    const available = offer.items
      .filter((item) => !committed.has(item.id))
      .map((item) => item.id)
      .sort()
    const selectedItemIds = available.filter((id) => selection.itemIds?.includes(id) === true)
    const itemIds = selectedItemIds.length >= offer.limit ? selectedItemIds : available
    return { itemIds, selectedItemIds, limit: offer.limit, outputs: offer.outputs }
  }

  public evaluate(order: InventoryOrder): Result<{ effects: InventoryEffect[]; reservations: Reservations }, InventoryProblem> {
    const offer = this.offer(order)
    if (offer === undefined) {
      return Result.Failure("INVENTORY_UNAVAILABLE")
    }
    const ids = new Set(order.itemIds)
    if (ids.size !== order.itemIds.length || ids.size < offer.minimum || ids.size > offer.limit) {
      return Result.Failure("ITEM_COUNT")
    }
    if ("output" in order && !offer.outputs.includes(order.output)) {
      return Result.Failure("OUTPUT_UNAVAILABLE")
    }
    const selected = offer.items.filter((item) => ids.has(item.id)).sort((a, b) => a.id.localeCompare(b.id))
    if (selected.length !== ids.size) {
      return Result.Failure("ITEM_UNAVAILABLE")
    }
    const reservations: Reservations = { cost: 0, itemIds: selected.map((item) => item.id) }
    if ("shipId" in order) {
      reservations.shipId = order.shipId
    }
    if ("buildingId" in order) {
      reservations.buildingId = order.buildingId
    }
    if (order.type === "load") {
      reservations.slots = selected.length
    }
    return Result.Success({ reservations, effects: offer.complete(selected, "output" in order ? order.output : "owner") })
  }

  private offer(selection: InventorySelection): Offer | undefined {
    const { playerId, turn } = this.facts
    switch (selection.type) {
      case "release": {
        const planet = this.facts.planets.find((p) => p.id === selection.planetId)
        if (planet === undefined || planet.ownerPlayerId === null) {
          return undefined
        }
        const items = this.warehouseItems(selection.planetId).filter((item) => item.ownerPlayerId === playerId)
        return {
          items,
          limit: items.length,
          minimum: 1,
          outputs: [],
          complete: (selected) => selected.map((item) => transfer(item, item.location, null)),
        }
      }
      case "refining": {
        const building = this.facts.buildings.find((entry) => entry.id === selection.buildingId)
        if (
          building === undefined ||
          !this.facts.planets.some((planet) => planet.id === building.planetId && planet.ownerPlayerId === playerId)
        ) {
          return undefined
        }
        const recipe = this.definitions[building.type].actions.find((action) => action.type === "refining")?.recipe
        if (recipe === undefined) {
          return undefined
        }
        const location = { kind: "warehouse", planetId: building.planetId } as const
        return {
          items: this.warehouseItems(building.planetId).filter((item) => item.ownerPlayerId === playerId && item.type === recipe.input),
          limit: recipe.inputCount,
          minimum: recipe.inputCount,
          outputs: ["owner", "public"],
          complete: (selected, output) => [
            {
              type: "refineItems",
              itemIds: selected.map((item) => item.id),
              item: {
                id: branded<ItemId>(`A-${building.planetId}-${building.site + 1}-${turn}`),
                type: recipe.output,
                mass: 1,
                location,
                ownerPlayerId: outputOwner(output, playerId),
                refinerPlayerId: playerId,
                originPlanetId: building.planetId,
                originSite: building.site,
                producedTurn: turn,
                haulHistory: [],
                components: selected.map((item) => MetalSchema.parse(item)),
              },
            },
          ],
        }
      }
      case "load":
      case "unload": {
        const ship = this.facts.ships.find((entry) => entry.id === selection.shipId)
        if (ship === undefined || ship.ownerPlayerId !== playerId || ship.trip !== null) {
          return undefined
        }
        const cargo = this.itemsAt({ kind: "cargo", shipId: ship.id })
        const planet = this.facts.planets.find((entry) => entry.id === ship.planetId)
        if (selection.type === "load") {
          if (planet === undefined || planet.ownerPlayerId === null) {
            return undefined
          }
          const slots = SHIP_TEMPLATES[ship.type].cargoSize - cargo.length
          return {
            items: this.warehouseItems(planet.id).filter((item) => item.ownerPlayerId === null || item.ownerPlayerId === playerId),
            limit: slots,
            minimum: 1,
            outputs: [],
            complete: (selected) =>
              selected.map((item) => {
                const effect = transfer(item, { kind: "cargo", shipId: ship.id }, playerId)
                if (item.ownerPlayerId === null) {
                  effect.claim = { type: "item", itemId: item.id }
                }
                return effect
              }),
          }
        }
        const items = cargo.filter((item) => item.producedTurn < turn && item.ownerPlayerId === playerId)
        if (ship.starId === SUN_ID) {
          return {
            items,
            limit: items.length,
            minimum: 1,
            outputs: ["public"],
            complete: (selected) => selected.map((item) => ({ ...transfer(item, { kind: "sun" }, null), delivery: { turn, playerId } })),
          }
        }
        const owner = planet?.ownerPlayerId
        if (planet === undefined || owner === undefined || owner === null) {
          return undefined
        }
        return {
          items,
          limit: items.length,
          minimum: 1,
          outputs: owner === playerId ? ["owner", "public"] : ["owner"],
          complete: (selected, output) =>
            selected.map((item) => transfer(item, { kind: "warehouse", planetId: planet.id }, outputOwner(output, owner))),
        }
      }
    }
  }

  private warehouseItems(planetId: PlanetId): LocatedItem[] {
    return this.itemsAt({ kind: "warehouse", planetId }).filter((item) => item.producedTurn < this.facts.turn)
  }

  private itemsAt(location: ItemLocation): readonly LocatedItem[] {
    return this.itemsByLocation.get(locationKey(location)) ?? []
  }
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

function transfer(item: LocatedItem, to: ItemLocation, ownerPlayerId: PlayerId | null): ItemTransfer {
  return { type: "transferItem", itemId: item.id, from: item.location, to, ownerPlayerId }
}
