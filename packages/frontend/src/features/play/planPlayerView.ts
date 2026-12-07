import type { PlayerView, PrivatePlanningState } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import type { InventorySelection, InventoryChoices } from "shared/domain/orders/inventoryRules.ts"
import type { Order } from "shared/domain/orders/Order.ts"
import type { OrderEffect } from "shared/domain/orders/orderRules.ts"
import type { BuildingId } from "shared/domain/world/buildings/Building.ts"
import type { BuildingDefinitions } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { ConstructionOrderIdSchema, type ConstructionOrder } from "shared/domain/world/buildings/ConstructionOrder.ts"
import type { ShipbuildOrder } from "shared/domain/world/buildings/ShipbuildOrder.ts"
import type { ItemId } from "shared/domain/world/Item.ts"
import type { ClaimOrder } from "shared/domain/world/ships/ClaimOrder.ts"
import type { ShipId } from "shared/domain/world/ships/Ship.ts"
import type { MoveOrder } from "shared/domain/world/ships/travel.ts"
import { planTurn, type DraftPreview, type TurnPlan } from "shared/turn-planning/planTurn.ts"
import { travelBodies } from "./ships/fleetNavigation.ts"

type IdentifiedInstruction<T extends Order["type"]> = Omit<Extract<Order, { type: T }>, "type"> & { id: string }
export type LoadOrder = IdentifiedInstruction<"load">
export type UnloadOrder = IdentifiedInstruction<"unload">
export type RefineOrder = IdentifiedInstruction<"refining">
export type ReleaseOrder = IdentifiedInstruction<"release">

export function projectedEffects(
  plan: TurnPlan | undefined,
  draft: DraftPreview | undefined,
): Array<{ effect: OrderEffect; action: Order["type"]; status: "Draft" | "Planned" }> {
  return [
    ...(plan?.accepted.flatMap(({ order, effects }) =>
      effects.map((effect) => ({ effect, action: order.payload.type, status: "Planned" as const })),
    ) ?? []),
    ...(draft?.effects.map((effect) => ({ effect, action: draft.order.type, status: "Draft" as const })) ?? []),
  ]
}

export type PlayerPlanning = {
  draftRefiningInputs?: { buildingId: BuildingId; itemIds: readonly ItemId[] }
  turnPlan: TurnPlan | undefined
  draft: DraftPreview | undefined
  available: string
  inventoryChoices: (selection: InventorySelection) => InventoryChoices
  moves: Map<ShipId, MoveOrder>
  constructionOrders: ConstructionOrder[]
  shipbuildOrders: ShipbuildOrder[]
  claimOrders: ClaimOrder[]
  loadOrders: LoadOrder[]
  unloadOrders: UnloadOrder[]
  refineOrders: RefineOrder[]
  releaseOrders: ReleaseOrder[]
}

export function planPlayerView(
  view: PlayerView,
  orders: PrivatePlanningState["orders"],
  definitions?: BuildingDefinitions,
): Omit<PlayerPlanning, "draft"> {
  const plan =
    view.turn === null
      ? undefined
      : planTurn(
          {
            gameId: view.gameId,
            turn: view.turn,
            playerId: view.player.id,
            balance: view.player.creditBalanceExact,
            planets: view.galaxy.systems.flatMap((system) =>
              system.planets.flatMap((planet) => (planet.observation === "current" ? [planet] : [])),
            ),
            buildings: view.buildings,
            ships: view.ships,
            items: [...view.warehouses.colonies.flatMap((colony) => colony.items), ...view.ships.flatMap((ship) => ship.cargo)],
            bodies: travelBodies(view.galaxy),
          },
          orders,
          definitions,
        )
  const planning: Omit<PlayerPlanning, "draft"> = {
    turnPlan: plan,
    available: plan?.available ?? view.player.creditBalanceExact,
    inventoryChoices: (selection) => {
      Assert.isDefined(plan)
      return plan.inventoryChoices(selection)
    },
    moves: new Map(),
    constructionOrders: [],
    shipbuildOrders: [],
    claimOrders: [],
    loadOrders: [],
    unloadOrders: [],
    refineOrders: [],
    releaseOrders: [],
  }
  for (const {
    order: { id, payload },
    effects,
    reservations,
  } of plan?.accepted ?? []) {
    switch (payload.type) {
      case "movement": {
        const departure = effects.find((effect) => effect.type === "depart")
        Assert.isDefined(departure)
        planning.moves.set(payload.shipId, { id, route: departure.route })
        break
      }
      case "construction":
        Assert.isDefined(reservations.site)
        planning.constructionOrders.push({
          id: ConstructionOrderIdSchema.parse(id),
          ...reservations.site,
          type: payload.buildingType,
          cost: reservations.cost,
        })
        break
      case "shipbuilding": {
        const launch = effects.find((effect) => effect.type === "launchShip")
        Assert.isDefined(launch)
        planning.shipbuildOrders.push({
          id,
          yardId: payload.buildingId,
          planetId: launch.planetId,
          type: launch.shipType,
          cost: reservations.cost,
        })
        break
      }
      case "colonization":
        Assert.isDefined(reservations.site)
        planning.claimOrders.push({ id, shipId: payload.shipId, planetId: reservations.site.planetId })
        break
      case "load":
        planning.loadOrders.push({ id, ...payload })
        break
      case "unload":
        planning.unloadOrders.push({ id, ...payload })
        break
      case "refining":
        planning.refineOrders.push({ id, ...payload })
        break
      case "release":
        planning.releaseOrders.push({ id, ...payload })
        break
    }
  }
  return planning
}
