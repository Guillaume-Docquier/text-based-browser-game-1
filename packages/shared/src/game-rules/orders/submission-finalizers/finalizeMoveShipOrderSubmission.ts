import { type Enumify, Result, type XY } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { AbilityType } from "#shared/domain/world/ships/abilities/AbilityType.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { calculateMoveShipOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateMoveShipOrderCost.ts"
import { ShipOrders } from "#shared/game-rules/orders/submission-finalizers/ShipOrders.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"

export type MoveShipOrderSubmissionContext = {
  ship: Ship | undefined
  committedOrders: readonly Order[]
  destination: XY | undefined
  credits: Credits
}
export type MoveShipOrderSubmissionError = Enumify<typeof MoveShipOrderSubmissionError>
export const MoveShipOrderSubmissionError = {
  SHIP_NOT_FOUND: "SHIP_NOT_FOUND",
  SHIP_NOT_OWNED: "SHIP_NOT_OWNED",
  SHIP_IN_TRANSIT: "SHIP_IN_TRANSIT",
  SHIP_MISSING_ABILITY: "SHIP_MISSING_ABILITY",
  INVALID_DESTINATION: "INVALID_DESTINATION",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
  SHIP_IS_CLAIMING_PLANET: "SHIP_IS_CLAIMING_PLANET",
  SHIP_IS_DEPARTING: "SHIP_IS_DEPARTING",
} as const

export function finalizeMoveShipOrderSubmission(
  draft: DraftOrderOfType<typeof OrderType.MOVE_SHIP>,
  context: MoveShipOrderSubmissionContext,
): Result<OrderOfType<typeof OrderType.MOVE_SHIP>, MoveShipOrderSubmissionError> {
  if (context.ship?.id !== draft.shipId) {
    return Result.Failure(MoveShipOrderSubmissionError.SHIP_NOT_FOUND)
  }
  if (context.ship.ownerPlayerId !== draft.playerId) {
    return Result.Failure(MoveShipOrderSubmissionError.SHIP_NOT_OWNED)
  }
  if (!ShipRules.hasAbility(context.ship, AbilityType.MOVE)) {
    return Result.Failure(MoveShipOrderSubmissionError.SHIP_MISSING_ABILITY)
  }
  if (!NavigationState.isStationed(context.ship.navigation)) {
    return Result.Failure(MoveShipOrderSubmissionError.SHIP_IN_TRANSIT)
  }
  if (!isValidDestination(context.destination, context.ship.navigation.at, draft.destination)) {
    return Result.Failure(MoveShipOrderSubmissionError.INVALID_DESTINATION)
  }
  if (ShipOrders.hasClaimPlanetOrder(context.ship.id, context.committedOrders)) {
    return Result.Failure(MoveShipOrderSubmissionError.SHIP_IS_CLAIMING_PLANET)
  }
  if (ShipOrders.hasMoveOrder(context.ship.id, context.committedOrders)) {
    return Result.Failure(MoveShipOrderSubmissionError.SHIP_IS_DEPARTING)
  }

  const cost = calculateMoveShipOrderCost(context.ship, context.destination)
  if (cost > context.committedOrders.reduce<number>((available, order) => available - order.cost, context.credits)) {
    return Result.Failure(MoveShipOrderSubmissionError.INSUFFICIENT_CREDITS)
  }

  return Result.Success({ ...draft, id: OrderId.create(), cost })
}

function isValidDestination(position: XY | undefined, station: BodyRef, target: BodyRef): position is XY {
  return position !== undefined && BodyRef.id(station) !== BodyRef.id(target)
}
