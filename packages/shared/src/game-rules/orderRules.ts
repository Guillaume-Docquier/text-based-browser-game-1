import { Result } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building, BuildingId, BuildingType } from "#shared/domain/world/buildings/Building.ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Ship, ShipId, ShipType } from "#shared/domain/world/ships/Ship.ts"
import type { BodyRef, TravelBody, TravelRoute } from "#shared/domain/world/ships/travel.ts"
import type { LocatedItem } from "#shared/domain/world/warehouse.ts"
import { BUILDING_DEFINITIONS, type BuildingDefinitions } from "./buildingDefinitions.ts"
import { canClaimPlanet } from "./ClaimOrder.ts"
import { CONSTRUCTION_COST } from "./ConstructionOrder.ts"
import { canAfford } from "./credits.ts"
import type { InventoryEffect } from "./inventoryEffects.ts"
import { InventoryRules, type InventoryProblem } from "./inventoryRules.ts"
import type { AcceptedOrder, Order } from "./Order.ts"
import { isFreeSite } from "./planetSurface.ts"
import { SHIPBUILD_COST } from "./ShipbuildOrder.ts"
import { SHIP_TEMPLATES } from "./shipDefinitions.ts"
import { quoteTravel, travelSegment } from "./travel.ts"

export type OrderFacts = Pick<AcceptedOrder, "gameId" | "turn" | "playerId"> & {
  readonly balance: string
  readonly planets: ReadonlyArray<Pick<Planet, "id" | "area" | "ownerPlayerId">>
  readonly buildings: readonly Building[]
  readonly ships: readonly Ship[]
  readonly items: readonly LocatedItem[]
  readonly bodies: readonly TravelBody[]
}

type Site = { planetId: PlanetId; site: number }
export type Reservations = {
  cost: number
  shipId?: ShipId
  buildingId?: BuildingId
  site?: Site
  itemIds?: readonly ItemId[]
  slots?: number
}

type PlanetClaim = { type: "planet"; planetId: PlanetId }
export type OrderEffect =
  | InventoryEffect
  | ((
      | { type: "chargeCredits"; playerId: PlayerId; amount: number }
      | { type: "depart"; shipId: ShipId; route: TravelRoute; segment: ReturnType<typeof travelSegment> }
      | { type: "placeBuilding"; buildingType: BuildingType; planetId: PlanetId; site: number }
      | { type: "launchShip"; buildingId: BuildingId; playerId: PlayerId; planetId: PlanetId; shipType: ShipType }
      | { type: "consumeShip"; shipId: ShipId; claim: PlanetClaim }
      | { type: "settlePlanet"; planetId: PlanetId; playerId: PlayerId }
    ) & { claim?: PlanetClaim })
export type OrderPreview = { reservations: Reservations; effects: OrderEffect[] }
export type OrderProblem =
  | InventoryProblem
  | "SHIP_UNAVAILABLE"
  | "BUILDING_UNAVAILABLE"
  | "CHOICE_UNAVAILABLE"
  | "DESTINATION_UNAVAILABLE"
  | "SITE_UNAVAILABLE"
  | "CLAIM_UNAVAILABLE"
  | "SHIP_RESERVED"
  | "BUILDING_RESERVED"
  | "SITE_RESERVED"
  | "INSUFFICIENT_CREDITS"

function preview(reservations: Reservations, playerId: PlayerId, ...effects: OrderEffect[]): Result<OrderPreview, OrderProblem> {
  if (reservations.cost > 0) {
    effects.push({ type: "chargeCredits", playerId, amount: reservations.cost })
  }
  return Result.Success({ reservations, effects })
}

export class OrderRules {
  public readonly inventory: InventoryRules
  private readonly facts: OrderFacts
  private readonly definitions: BuildingDefinitions
  private readonly planets: ReadonlyMap<PlanetId, OrderFacts["planets"][number]>
  private readonly buildings: ReadonlyMap<BuildingId, Building>
  private readonly ships: ReadonlyMap<ShipId, OrderFacts["ships"][number]>
  private readonly bodies: ReadonlyMap<string, TravelBody>

  public constructor(facts: OrderFacts, definitions = BUILDING_DEFINITIONS) {
    this.inventory = new InventoryRules(facts, definitions)
    this.facts = facts
    this.definitions = definitions
    this.planets = new Map(facts.planets.map((planet) => [planet.id, planet]))
    this.buildings = new Map(facts.buildings.map((building) => [building.id, building]))
    this.ships = new Map(facts.ships.map((ship) => [ship.id, ship]))
    this.bodies = new Map(facts.bodies.map((body) => [bodyKey(body), body]))
  }

  public ownedBuilding(id: BuildingId): Building | undefined {
    const building = this.buildings.get(id)
    return building !== undefined && this.planets.get(building.planetId)?.ownerPlayerId === this.facts.playerId ? building : undefined
  }

  public evaluate(
    order: Order,
    available = this.facts.balance,
    reserved: readonly Reservations[] = [],
  ): Result<OrderPreview, OrderProblem> {
    const quote = this.quote(order, reserved)
    if (Result.isFailure(quote)) {
      return quote
    }
    return canAfford(available, quote.value.reservations.cost) ? quote : Result.Failure("INSUFFICIENT_CREDITS")
  }

  public quote(order: Order, reserved: readonly Reservations[]): Result<OrderPreview, OrderProblem> {
    const result = this.evaluateInstruction(order)
    if (Result.isFailure(result)) {
      return result
    }
    const required = result.value.reservations
    const conflict = reservationConflict(required, reserved)
    if (conflict !== undefined) {
      return Result.Failure(conflict)
    }
    return result
  }

  private evaluateInstruction(order: Order): Result<OrderPreview, OrderProblem> {
    const playerId = this.facts.playerId
    switch (order.type) {
      case "load":
      case "unload":
      case "release":
      case "refining":
        return this.inventory.evaluate(order)
      case "movement": {
        const ship = this.ships.get(order.shipId)
        if (ship === undefined || ship.ownerPlayerId !== playerId || ship.trip !== null) {
          return Result.Failure("SHIP_UNAVAILABLE")
        }
        const station =
          ship.planetId !== null
            ? { kind: "planet" as const, id: ship.planetId }
            : ship.starId !== null
              ? { kind: "star" as const, id: ship.starId }
              : undefined
        const origin = station === undefined ? undefined : this.bodies.get(bodyKey(station))
        const destination = this.bodies.get(bodyKey(order.destination))
        if (origin === undefined) {
          return Result.Failure("SHIP_UNAVAILABLE")
        }
        if (destination === undefined || destination === origin) {
          return Result.Failure("DESTINATION_UNAVAILABLE")
        }
        const route = quoteTravel(origin, destination, SHIP_TEMPLATES[ship.type], this.inventory.cargoMasses(ship.id))
        return preview({ cost: route.cost, shipId: ship.id }, playerId, {
          type: "depart",
          shipId: ship.id,
          route,
          segment: travelSegment(route, 0),
        })
      }
      case "colonization": {
        const ship = this.ships.get(order.shipId)
        const planet = ship === undefined || ship.planetId === null ? undefined : this.planets.get(ship.planetId)
        if (ship === undefined || ship.trip !== null || planet === undefined || !canClaimPlanet(ship, planet, playerId)) {
          return Result.Failure("CLAIM_UNAVAILABLE")
        }
        const site = { planetId: planet.id, site: 0 }
        const claim = { type: "planet", planetId: planet.id } as const
        return preview(
          { cost: 0, shipId: ship.id, site },
          playerId,
          { type: "consumeShip", shipId: ship.id, claim },
          { type: "settlePlanet", planetId: planet.id, playerId, claim },
          { type: "placeBuilding", ...site, buildingType: "COMMAND_CENTER", claim },
        )
      }
      case "construction":
      case "shipbuilding": {
        const building = this.ownedBuilding(order.buildingId)
        if (building === undefined) {
          return Result.Failure("BUILDING_UNAVAILABLE")
        }
        const { planetId, id: buildingId } = building
        const actions = this.definitions[building.type].actions
        if (order.type === "shipbuilding") {
          const action = actions.find((granted) => granted.type === "shipbuilding")
          if (action === undefined) {
            return Result.Failure("BUILDING_UNAVAILABLE")
          }
          if (!action.shipTypes.includes(order.shipType)) {
            return Result.Failure("CHOICE_UNAVAILABLE")
          }
          return preview({ cost: SHIPBUILD_COST[order.shipType], buildingId }, playerId, {
            type: "launchShip",
            buildingId,
            planetId,
            shipType: order.shipType,
            playerId,
          })
        }
        const action = actions.find((granted) => granted.type === "construction")
        if (action === undefined) {
          return Result.Failure("BUILDING_UNAVAILABLE")
        }
        if (!action.buildingTypes.includes(order.buildingType)) {
          return Result.Failure("CHOICE_UNAVAILABLE")
        }
        const area = this.planets.get(planetId)?.area ?? 0
        if (!isFreeSite(planetId, area, order.site, this.facts.buildings)) {
          return Result.Failure("SITE_UNAVAILABLE")
        }
        const site = { planetId, site: order.site }
        return preview({ cost: CONSTRUCTION_COST[order.buildingType], buildingId, site }, playerId, {
          type: "placeBuilding",
          ...site,
          buildingType: order.buildingType,
        })
      }
    }
  }
}

function bodyKey(body: BodyRef): string {
  return body.kind + ":" + body.id
}

function reservationConflict(required: Reservations, reserved: readonly Reservations[]): OrderProblem | undefined {
  if (required.shipId !== undefined && reserved.some((entry) => entry.shipId === required.shipId)) {
    return "SHIP_RESERVED"
  }
  if (required.buildingId !== undefined && reserved.some((entry) => entry.buildingId === required.buildingId)) {
    return "BUILDING_RESERVED"
  }
  const site = required.site
  if (site !== undefined && reserved.some((entry) => entry.site?.planetId === site.planetId && entry.site.site === site.site)) {
    return "SITE_RESERVED"
  }
  if (required.itemIds?.some((id) => reserved.some((entry) => entry.itemIds?.includes(id) === true)) === true) {
    return "ITEM_RESERVED"
  }
  return undefined
}
