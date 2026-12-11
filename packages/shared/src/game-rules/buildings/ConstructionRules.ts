import { type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { BuildStructureOrderDetails } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import type { OrderDetails } from "#shared/domain/orders/OrderDetails.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { ModifierType } from "#shared/domain/world/buildings/modifiers/ModifierType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { BuildingTraits } from "./BuildingTraits.ts"

export type ConstructionContext = {
  playerId: PlayerId
  credits: Credits
  planets: readonly Planet[]
  buildings: readonly Building[]
  orders: readonly OrderDetails[]
}

export type ConstructionError = Enumify<typeof ConstructionError>
export const ConstructionError = {
  BUILDING_NOT_BUILDABLE: "BUILDING_NOT_BUILDABLE",
  PLANET_NOT_OWNED: "PLANET_NOT_OWNED",
  INVALID_AREA: "INVALID_AREA",
  AREA_OCCUPIED: "AREA_OCCUPIED",
  CONSTRUCTION_CAPACITY_USED: "CONSTRUCTION_CAPACITY_USED",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
} as const

export const ConstructionErrorMessages: Record<ConstructionError, string> = {
  BUILDING_NOT_BUILDABLE: "A Command Center cannot be built with a build order.",
  PLANET_NOT_OWNED: "You must own this planet to build here.",
  INVALID_AREA: "This area does not exist on the planet.",
  AREA_OCCUPIED: "This area already has a building or a build order.",
  CONSTRUCTION_CAPACITY_USED: "All construction capacity on this planet has been used this turn.",
  INSUFFICIENT_CREDITS: "Insufficient credits for this building.",
}

function isAreaOccupied(order: BuildStructureOrderDetails, context: ConstructionContext): boolean {
  return (
    context.buildings.some((building) => building.planetId === order.planetId && building.area === order.area) ||
    context.orders.some(
      (pending) => pending.type === OrderType.BUILD_STRUCTURE && pending.planetId === order.planetId && pending.area === order.area,
    )
  )
}

export const ConstructionRules = {
  capacity(planetId: PlanetId, buildings: readonly Building[]): number {
    return buildings
      .filter((building) => building.planetId === planetId)
      .reduce(
        (total, building) =>
          total +
          BuildingTraits[building.type].modifiers.reduce(
            (sum, modifier) => sum + (modifier.type === ModifierType.CONSTRUCTION_CAPACITY ? modifier.quantity : 0),
            0,
          ),
        0,
      )
  },
  committedCount(planetId: PlanetId, orders: readonly OrderDetails[]): number {
    return orders.filter((order) => order.type === OrderType.BUILD_STRUCTURE && order.planetId === planetId).length
  },
  committedCost(orders: readonly OrderDetails[]): Credits {
    return Credits.create(
      orders.reduce(
        (total, order) => total + (order.type === OrderType.BUILD_STRUCTURE ? BuildingTraits[order.buildingType].baseCost : 0),
        0,
      ),
    )
  },
  validate(order: BuildStructureOrderDetails, context: ConstructionContext): Result<Credits, ConstructionError> {
    if (!BuildingTraits[order.buildingType].canBuild) {
      return Result.Failure(ConstructionError.BUILDING_NOT_BUILDABLE)
    }
    const planet = context.planets.find(({ id }) => id === order.planetId)
    if (planet === undefined || planet.ownerPlayerId !== context.playerId) {
      return Result.Failure(ConstructionError.PLANET_NOT_OWNED)
    }
    if (order.area > planet.area) {
      return Result.Failure(ConstructionError.INVALID_AREA)
    }
    if (isAreaOccupied(order, context)) {
      return Result.Failure(ConstructionError.AREA_OCCUPIED)
    }
    if (ConstructionRules.committedCount(planet.id, context.orders) >= ConstructionRules.capacity(planet.id, context.buildings)) {
      return Result.Failure(ConstructionError.CONSTRUCTION_CAPACITY_USED)
    }
    const cost = BuildingTraits[order.buildingType].baseCost
    if (cost > context.credits - ConstructionRules.committedCost(context.orders)) {
      return Result.Failure(ConstructionError.INSUFFICIENT_CREDITS)
    }
    return Result.Success(cost)
  },
}
