import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { availableCredits, canAfford } from "#shared/domain/games/credits.ts"
import type { AcceptedOrder, Order } from "#shared/domain/orders/Order.ts"
import {
  OrderRules,
  type EvaluatedOrder,
  type OrderFacts,
  type OrderPreview,
  type OrderProblem,
  type Reservations,
} from "#shared/domain/orders/orderRules.ts"
import type { BuildingId } from "#shared/domain/world/buildings/Building.ts"
import { BUILDING_DEFINITIONS, type BuildingAction } from "#shared/domain/world/buildings/buildingDefinitions.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { planetSurface } from "#shared/domain/world/planets/planetSurface.ts"
import type { ShipId, ShipType } from "#shared/domain/world/ships/Ship.ts"
import { bodyRef, type BodyRef } from "#shared/domain/world/ships/travel.ts"

type Construction = Extract<Order, { type: "construction" }>
export type PlannedOrder = AcceptedOrder & { payload: EvaluatedOrder }
type ConstructionSelection = Partial<Pick<Construction, "site" | "buildingType">>
export type TurnPlan = {
  accepted: ReadonlyArray<OrderPreview & { order: PlannedOrder }>
  available: string
  evaluate: (order: EvaluatedOrder) => Result<OrderPreview, OrderProblem>
  buildingActions: (buildingId: BuildingId) => readonly BuildingAction[]
  shipActions: (shipId: ShipId) => Array<"movement" | "colonization">
  constructionChoices: (
    buildingId: BuildingId,
    selection?: ConstructionSelection,
  ) => { buildingTypes: Array<Construction["buildingType"]>; sites: number[] }
  shipbuildingChoices: (buildingId: BuildingId) => ShipType[]
  movementDestinations: (shipId: ShipId) => BodyRef[]
  shipsForDestination: (destination: BodyRef) => ShipId[]
  colonizationChoices: (planetId?: PlanetId) => ShipId[]
}

export function planTurn(facts: OrderFacts, orders: readonly PlannedOrder[], definitions = BUILDING_DEFINITIONS): TurnPlan {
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

  function evaluate(order: EvaluatedOrder): Result<OrderPreview, OrderProblem> {
    const result = rules.evaluate(order)
    if (Result.isFailure(result)) {
      return result
    }
    const required = result.value.reservations
    const conflict = reservationConflict(required, reserved)
    if (conflict !== undefined) {
      return Result.Failure(conflict)
    }
    return canAfford(available, required.cost) ? result : Result.Failure("INSUFFICIENT_CREDITS")
  }

  function eligible(order: EvaluatedOrder): boolean {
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
    buildingActions,
    shipActions(shipId: ShipId) {
      const actions: Array<"movement" | "colonization"> = []
      if (facts.bodies.some((destination) => eligible({ type: "movement", shipId, destination }))) {
        actions.push("movement")
      }
      if (eligible({ type: "colonization", shipId })) {
        actions.push("colonization")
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
  return undefined
}
