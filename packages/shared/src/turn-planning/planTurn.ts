import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { availableCredits, canAfford } from "#shared/domain/games/credits.ts"
import type { InventoryChoices, InventorySelection } from "#shared/domain/orders/inventoryRules.ts"
import type { AcceptedOrder, Order } from "#shared/domain/orders/Order.ts"
import { OrderRules, type OrderFacts, type OrderPreview, type OrderProblem } from "#shared/domain/orders/orderRules.ts"
import type { BuildingId, BuildingType } from "#shared/domain/world/buildings/Building.ts"
import { BUILDING_DEFINITIONS, type BuildingAction, type BuildingDefinition } from "#shared/domain/world/buildings/buildingDefinitions.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { planetSurface } from "#shared/domain/world/planets/planetSurface.ts"
import type { ShipId, ShipType } from "#shared/domain/world/ships/Ship.ts"
import { bodyRef, type BodyRef } from "#shared/domain/world/ships/travel.ts"

type Construction = Extract<Order, { type: "construction" }>
type ConstructionSelection = Partial<Pick<Construction, "site" | "buildingType">>
export type DraftPreview = OrderPreview & { order: Order; affordable: boolean; remaining: string }
export type TurnPlan = {
  accepted: ReadonlyArray<OrderPreview & { order: AcceptedOrder }>
  available: string
  previewDraft: (order: Order) => DraftPreview | undefined
  evaluate: (order: Order) => Result<OrderPreview, OrderProblem>
  inventoryChoices: (selection: InventorySelection) => InventoryChoices
  buildingActions: (buildingId: BuildingId) => readonly BuildingAction[]
  buildingDefinition: (type: BuildingType) => BuildingDefinition
  shipActions: (shipId: ShipId) => Array<"movement" | "colonization" | "load" | "unload">
  constructionChoices: (
    buildingId: BuildingId,
    selection?: ConstructionSelection,
  ) => { buildingTypes: Array<Construction["buildingType"]>; sites: number[] }
  shipbuildingChoices: (buildingId: BuildingId) => ShipType[]
  movementDestinations: (shipId: ShipId) => BodyRef[]
  shipsForDestination: (destination: BodyRef) => ShipId[]
  colonizationChoices: (planetId?: PlanetId) => ShipId[]
}

export function planTurn(facts: OrderFacts, orders: readonly AcceptedOrder[], definitions = BUILDING_DEFINITIONS): TurnPlan {
  const rules = new OrderRules(facts, definitions)
  const accepted = orders
    .filter((order) => order.gameId === facts.gameId && order.turn === facts.turn && order.playerId === facts.playerId)
    .toSorted((a, b) => a.id.localeCompare(b.id))
    .map((order) => {
      const result = rules.evaluate(order.payload)
      Assert.isSuccess(result)
      return { order, ...result.value }
    })
  const reserved = accepted.map((entry) => entry.reservations)
  const available = availableCredits(facts.balance, reserved)

  function evaluate(order: Order): Result<OrderPreview, OrderProblem> {
    return rules.evaluate(order, available, reserved)
  }

  function eligible(order: Order): boolean {
    return Result.isSuccess(evaluate(order))
  }

  function buildingActions(buildingId: BuildingId): readonly BuildingAction[] {
    const building = rules.ownedBuilding(buildingId)
    if (building === undefined || reserved.some((entry) => entry.buildingId === buildingId)) {
      return []
    }
    return definitions[building.type].actions
  }

  return {
    accepted,
    available,
    evaluate,
    previewDraft(order) {
      const quote = rules.quote(order, reserved)
      if (Result.isFailure(quote)) {
        return undefined
      }
      const { reservations } = quote.value
      return {
        ...quote.value,
        order,
        affordable: canAfford(available, reservations.cost),
        remaining: availableCredits(available, [reservations]),
      }
    },
    inventoryChoices: (selection) => rules.inventory.choices(selection, reserved),
    buildingActions,
    buildingDefinition: (type) => definitions[type],
    shipActions(shipId: ShipId) {
      const actions: Array<"movement" | "colonization" | "load" | "unload"> = []
      if (facts.bodies.some((destination) => eligible({ type: "movement", shipId, destination }))) {
        actions.push("movement")
      }
      if (eligible({ type: "colonization", shipId })) {
        actions.push("colonization")
      }
      for (const type of ["load", "unload"] as const) {
        if (rules.inventory.choices({ type, shipId }, reserved).itemIds.length > 0) {
          actions.push(type)
        }
      }
      return actions
    },
    constructionChoices(buildingId: BuildingId, selection: ConstructionSelection = {}) {
      const planetId = rules.ownedBuilding(buildingId)?.planetId
      const sites = planetSurface(facts.planets.find((planet) => planet.id === planetId)?.area ?? 0).map((hex) => hex.site)
      const types = buildingActions(buildingId).find((action) => action.type === "construction")?.buildingTypes ?? []
      const canBuild = (buildingType: Construction["buildingType"], site: number): boolean =>
        eligible({ type: "construction", buildingId, site, buildingType })
      const selectedSites = selection.site === undefined ? sites : [selection.site]
      const selectedTypes = selection.buildingType === undefined ? types : [selection.buildingType]
      return {
        buildingTypes: types.filter((type) => selectedSites.some((site) => canBuild(type, site))),
        sites: sites.filter((site) => selectedTypes.some((type) => canBuild(type, site))),
      }
    },
    shipbuildingChoices(buildingId: BuildingId) {
      const types = buildingActions(buildingId).find((action) => action.type === "shipbuilding")?.shipTypes ?? []
      return types.filter((shipType) => eligible({ type: "shipbuilding", buildingId, shipType }))
    },
    movementDestinations(shipId: ShipId) {
      return facts.bodies.filter((destination) => eligible({ type: "movement", shipId, destination })).map(bodyRef)
    },
    shipsForDestination(destination: BodyRef) {
      return facts.ships.filter((ship) => eligible({ type: "movement", shipId: ship.id, destination })).map((ship) => ship.id)
    },
    colonizationChoices(planetId?: PlanetId) {
      return facts.ships
        .filter((ship) => (planetId === undefined || planetId === ship.planetId) && eligible({ type: "colonization", shipId: ship.id }))
        .map((ship) => ship.id)
    },
  }
}
