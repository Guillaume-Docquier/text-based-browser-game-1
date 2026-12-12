import { type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { BuildStructureOrderDetails } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { ModifierType } from "#shared/domain/world/buildings/modifiers/ModifierType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"

export type BuildOrderError = Enumify<typeof BuildOrderError>
export const BuildOrderError = {
  BUILDING_NOT_BUILDABLE: "BUILDING_NOT_BUILDABLE",
  PLANET_NOT_OWNED: "PLANET_NOT_OWNED",
  AREA_NOT_AVAILABLE: "AREA_NOT_AVAILABLE",
  NO_CONSTRUCTION_CAPACITY: "NO_CONSTRUCTION_CAPACITY",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
} as const

export function constructionCapacity(buildings: ReadonlyArray<Pick<Building, "type">>): number {
  return buildings
    .flatMap(({ type }) => BuildingTraits[type].modifiers)
    .reduce((total, modifier) => total + (modifier.type === ModifierType.CONSTRUCTION_CAPACITY ? modifier.quantity : 0), 0)
}

export function committedConstructionCost(orders: readonly BuildStructureOrderDetails[]): number {
  return orders.reduce((total, order) => total + BuildingTraits[order.buildingType].baseCost, 0)
}

export type BuildOrderContext = {
  playerId: PlayerId
  credits: number
  planet: Pick<Planet, "id" | "ownerPlayerId" | "area"> | undefined
  buildings: ReadonlyArray<Pick<Building, "area" | "type">>
  orders: readonly BuildStructureOrderDetails[]
}

export function validateBuildOrder(
  order: BuildStructureOrderDetails,
  { playerId, credits, planet, buildings, orders }: BuildOrderContext,
): Result<BuildStructureOrderDetails, BuildOrderError> {
  const traits = BuildingTraits[order.buildingType]
  if (!traits.canBuild) {
    return Result.Failure(BuildOrderError.BUILDING_NOT_BUILDABLE)
  }

  if (planet?.id !== order.planetId || planet.ownerPlayerId !== playerId) {
    return Result.Failure(BuildOrderError.PLANET_NOT_OWNED)
  }

  const planetOrders = orders.filter(({ planetId }) => planetId === planet.id)
  if (!isAreaAvailable(order.area, planet.area, buildings, planetOrders)) {
    return Result.Failure(BuildOrderError.AREA_NOT_AVAILABLE)
  }

  if (planetOrders.length >= constructionCapacity(buildings)) {
    return Result.Failure(BuildOrderError.NO_CONSTRUCTION_CAPACITY)
  }

  if (traits.baseCost > credits - committedConstructionCost(orders)) {
    return Result.Failure(BuildOrderError.INSUFFICIENT_CREDITS)
  }

  return Result.Success(order)
}

function isAreaAvailable(
  target: BuildStructureOrderDetails["area"],
  areaCount: number,
  buildings: BuildOrderContext["buildings"],
  orders: BuildOrderContext["orders"],
): boolean {
  return target <= areaCount && !buildings.some(({ area }) => area === target) && !orders.some(({ area }) => area === target)
}

export function isBuildOrder<T extends { type: string }>(order: T): order is Extract<T, { type: typeof OrderType.BUILD_STRUCTURE }> {
  return order.type === OrderType.BUILD_STRUCTURE
}
