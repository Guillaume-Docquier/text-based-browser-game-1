import { type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Player } from "#shared/domain/players/Player.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { constructionCapacity } from "#shared/game-rules/buildings/constructionCapacity.ts"
import { calculateBuildStructureOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"

type BuildStructureDraftOrder = DraftOrderOfType<typeof OrderType.BUILD_STRUCTURE>

export type BuildStructureOrderSubmissionContext = {
  player: Pick<Player, "id" | "credits">
  planet: Planet
  planetBuildings: readonly Building[]
  committedOrders: readonly Order[]
}

export type BuildStructureOrderSubmissionError = Enumify<typeof BuildStructureOrderSubmissionError>
export const BuildStructureOrderSubmissionError = {
  PLANET_NOT_OWNED: "PLANET_NOT_OWNED",
  AREA_DOES_NOT_EXIST: "AREA_DOES_NOT_EXIST",
  AREA_ALREADY_IN_USE: "AREA_ALREADY_IN_USE",
  INSUFFICIENT_CONSTRUCTION_CAPACITY: "INSUFFICIENT_CONSTRUCTION_CAPACITY",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
} as const

export function finalizeBuildStructureOrderSubmission(
  draftOrder: BuildStructureDraftOrder,
  { player, planet, planetBuildings, committedOrders }: BuildStructureOrderSubmissionContext,
): Result<Order, BuildStructureOrderSubmissionError> {
  if (draftOrder.playerId !== planet.ownerPlayerId) {
    return Result.Failure(BuildStructureOrderSubmissionError.PLANET_NOT_OWNED)
  }
  if (draftOrder.area > planet.area) {
    return Result.Failure(BuildStructureOrderSubmissionError.AREA_DOES_NOT_EXIST)
  }

  const buildings = planetBuildings.filter((building) => building.planetId === planet.id)
  const futureBuildings = committedOrders
    .filter((order) => order.type === OrderType.BUILD_STRUCTURE)
    .filter((build) => build.planetId === planet.id)

  if ([...buildings, ...futureBuildings].some(({ area }) => area === draftOrder.area)) {
    return Result.Failure(BuildStructureOrderSubmissionError.AREA_ALREADY_IN_USE)
  }
  if (futureBuildings.length >= constructionCapacity(buildings)) {
    return Result.Failure(BuildStructureOrderSubmissionError.INSUFFICIENT_CONSTRUCTION_CAPACITY)
  }

  const orderCost = calculateBuildStructureOrderCost(draftOrder)
  if (orderCost > committedOrders.reduce<number>((total, order) => total - order.cost, player.credits)) {
    return Result.Failure(BuildStructureOrderSubmissionError.INSUFFICIENT_CREDITS)
  }

  return Result.Success({
    ...draftOrder,
    cost: orderCost,
    id: OrderId.create(),
  })
}
