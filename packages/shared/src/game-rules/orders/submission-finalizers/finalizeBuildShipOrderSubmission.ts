import { type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { AbilityType } from "#shared/domain/world/buildings/abilities/AbilityType.ts"
import type { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"
import { calculateBuildShipOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateBuildShipOrderCost.ts"

export type BuildShipOrderSubmissionContext = {
  buildingType: BuildingType
  ownerPlayerId: PlayerId | null
  credits: Credits
  committedOrders: readonly Order[]
}

export type BuildShipOrderSubmissionError = Enumify<typeof BuildShipOrderSubmissionError>
export const BuildShipOrderSubmissionError = {
  PLANET_NOT_OWNED: "PLANET_NOT_OWNED",
  CANNOT_BUILD_SHIPS: "CANNOT_BUILD_SHIPS",
  SHIPYARD_ALREADY_ORDERED: "SHIPYARD_ALREADY_ORDERED",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
} as const

export function finalizeBuildShipOrderSubmission(
  draft: DraftOrderOfType<typeof OrderType.BUILD_SHIP>,
  { buildingType, ownerPlayerId, credits, committedOrders }: BuildShipOrderSubmissionContext,
): Result<OrderOfType<typeof OrderType.BUILD_SHIP>, BuildShipOrderSubmissionError> {
  if (ownerPlayerId !== draft.playerId) {
    return Result.Failure(BuildShipOrderSubmissionError.PLANET_NOT_OWNED)
  }
  if (!BuildingTraits[buildingType].abilities.some(({ type }) => type === AbilityType.BUILD_SHIP)) {
    return Result.Failure(BuildShipOrderSubmissionError.CANNOT_BUILD_SHIPS)
  }
  if (committedOrders.some((order) => order.type === OrderType.BUILD_SHIP && order.shipyardId === draft.shipyardId)) {
    return Result.Failure(BuildShipOrderSubmissionError.SHIPYARD_ALREADY_ORDERED)
  }

  const cost = calculateBuildShipOrderCost(draft)
  if (cost > committedOrders.reduce<number>((available, order) => available - order.cost, credits)) {
    return Result.Failure(BuildShipOrderSubmissionError.INSUFFICIENT_CREDITS)
  }

  return Result.Success({ ...draft, cost, id: OrderId.create() })
}
