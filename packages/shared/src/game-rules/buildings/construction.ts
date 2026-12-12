import type { BuildStructureOrderDetails } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import type { OrderDetails } from "#shared/domain/orders/OrderDetails.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { ModifierType } from "#shared/domain/world/buildings/modifiers/ModifierType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { BuildingTraits } from "./BuildingTraits.ts"

export function committedBuildCost(orders: readonly OrderDetails[]): number {
  return orders.reduce(
    (cost, order) => (order.type === OrderType.BUILD_STRUCTURE ? cost + BuildingTraits[order.buildingType].baseCost : cost),
    0,
  )
}

export function constructionCapacity(buildings: ReadonlyArray<Pick<Building, "type">>): number {
  return buildings
    .flatMap(({ type }) => BuildingTraits[type].modifiers)
    .reduce((total, modifier) => (modifier.type === ModifierType.CONSTRUCTION_CAPACITY ? total + modifier.quantity : total), 0)
}

export function planetBuildOrders(orders: readonly Order[], planetId: PlanetId): Array<Extract<Order, BuildStructureOrderDetails>> {
  return orders.filter(
    (order): order is Extract<Order, BuildStructureOrderDetails> => order.type === OrderType.BUILD_STRUCTURE && order.planetId === planetId,
  )
}

export type ConstructionSite = {
  planet: Pick<Planet, "id" | "ownerPlayerId" | "area"> | undefined
  buildings: ReadonlyArray<Pick<Building, "type" | "area">>
  playerId: PlayerId
  credits: Credits
  orders: readonly Order[]
}

export function canSubmitBuildOrder(order: BuildStructureOrderDetails, site: ConstructionSite): boolean {
  const { buildings, credits, orders } = site
  const traits = BuildingTraits[order.buildingType]
  if (!traits.buildableByOrder || !isEmptyOwnedArea(order, site)) {
    return false
  }
  const committed = planetBuildOrders(orders, order.planetId)
  return (
    credits - committedBuildCost(orders) >= traits.baseCost &&
    committed.length < constructionCapacity(buildings) &&
    committed.every((build) => build.area !== order.area)
  )
}

function isEmptyOwnedArea(order: BuildStructureOrderDetails, { planet, playerId, buildings }: ConstructionSite): boolean {
  return (
    planet?.id === order.planetId &&
    planet.ownerPlayerId === playerId &&
    order.area <= planet.area &&
    buildings.every((building) => building.area !== order.area)
  )
}
