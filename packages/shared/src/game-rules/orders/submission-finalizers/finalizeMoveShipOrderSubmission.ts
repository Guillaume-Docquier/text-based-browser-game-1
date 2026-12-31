import { type Enumify, Result, type XY } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { calculateMoveShipOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateMoveShipOrderCost.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import { getShipForOrder } from "./getShipForOrder.ts"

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
  SHIP_ALREADY_ORDERED: "SHIP_ALREADY_ORDERED",
  SHIP_MISSING_ABILITY: "SHIP_MISSING_ABILITY",
  INVALID_DESTINATION: "INVALID_DESTINATION",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
} as const

export function finalizeMoveShipOrderSubmission(
  draft: DraftOrderOfType<typeof OrderType.MOVE_SHIP>,
  context: MoveShipOrderSubmissionContext,
): Result<Order, MoveShipOrderSubmissionError> {
  const result = getShipForOrder(draft, context)
  if (Result.isFailure(result)) {
    return result
  }

  const ship = result.value
  if (!ShipRules.canDepart(ship)) {
    return Result.Failure(MoveShipOrderSubmissionError.SHIP_MISSING_ABILITY)
  }
  const { destination, committedOrders, credits } = context
  if (!isDestination(destination, ship.navigation.at, draft.destination)) {
    return Result.Failure(MoveShipOrderSubmissionError.INVALID_DESTINATION)
  }

  const cost = calculateMoveShipOrderCost(ship, destination)
  if (cost > committedOrders.reduce<number>((available, order) => available - order.cost, credits)) {
    return Result.Failure(MoveShipOrderSubmissionError.INSUFFICIENT_CREDITS)
  }
  return Result.Success({ ...draft, id: OrderId.create(), cost })
}

function isDestination(position: XY | undefined, station: BodyRef, target: BodyRef): position is XY {
  return position !== undefined && BodyRef.id(station) !== BodyRef.id(target)
}
