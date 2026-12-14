import { branded, type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { ValidOrder } from "#shared/domain/orders/ValidOrder.ts"
import type { Player } from "#shared/domain/players/Player.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { ModifierType } from "#shared/domain/world/buildings/modifiers/ModifierType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"

type BuildStructureOrder = OrderOfType<typeof OrderType.BUILD_STRUCTURE>

export type BuildStructureOrderValidationContext = {
  player: Pick<Player, "id" | "credits">
  planet: Planet
  planetBuildings: readonly Building[]
  committedOrders: readonly Order[]
}

type BuildStructureOrderValidationError = Enumify<typeof BuildStructureOrderValidationError>
const BuildStructureOrderValidationError = {
  PLANET_NOT_OWNED: "PLANET_NOT_OWNED",
  AREA_DOES_NOT_EXIST: "AREA_DOES_NOT_EXIST",
  AREA_ALREADY_IN_USE: "AREA_ALREADY_IN_USE",
  INSUFFICIENT_CONSTRUCTION_CAPACITY: "INSUFFICIENT_CONSTRUCTION_CAPACITY",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
} as const

export function validateBuildStructureOrder(
  order: BuildStructureOrder,
  { player, planet, planetBuildings, committedOrders }: BuildStructureOrderValidationContext,
): Result<ValidOrder, BuildStructureOrderValidationError> {
  if (order.playerId !== player.id || order.planetId !== planet.id || planet.ownerPlayerId !== player.id) {
    return Result.Failure(BuildStructureOrderValidationError.PLANET_NOT_OWNED)
  }
  if (order.area > planet.area) {
    return Result.Failure(BuildStructureOrderValidationError.AREA_DOES_NOT_EXIST)
  }

  const buildings = planetBuildings.filter((building) => building.planetId === planet.id)
  const builds = committedBuildsForTurn(order, committedOrders)
  const planetBuilds = builds.filter((build) => build.planetId === planet.id)
  if ([...buildings, ...planetBuilds].some(({ area }) => area === order.area)) {
    return Result.Failure(BuildStructureOrderValidationError.AREA_ALREADY_IN_USE)
  }
  if (planetBuilds.length >= constructionCapacity(buildings)) {
    return Result.Failure(BuildStructureOrderValidationError.INSUFFICIENT_CONSTRUCTION_CAPACITY)
  }

  const committedCost = builds.reduce((total, build) => total + BuildingTraits[build.buildingType].cost, 0)
  if (BuildingTraits[order.buildingType].cost > player.credits - committedCost) {
    return Result.Failure(BuildStructureOrderValidationError.INSUFFICIENT_CREDITS)
  }

  return Result.Success(branded(order))
}

function committedBuildsForTurn({ gameId, turn, playerId }: BuildStructureOrder, orders: readonly Order[]): BuildStructureOrder[] {
  return orders
    .filter((order) => order.type === OrderType.BUILD_STRUCTURE)
    .filter((build) => build.gameId === gameId && build.turn === turn && build.playerId === playerId)
}

function constructionCapacity(buildings: readonly Building[]): number {
  let capacity = 0
  for (const building of buildings) {
    for (const modifier of BuildingTraits[building.type].modifiers) {
      if (modifier.type === ModifierType.CONSTRUCTION_CAPACITY) {
        capacity += modifier.quantity
      }
    }
  }
  return capacity
}
