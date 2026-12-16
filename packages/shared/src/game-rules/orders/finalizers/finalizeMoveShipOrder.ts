import { type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { ShipAbility, ShipTraits } from "../../ships/ShipTraits.ts"
import { estimateTrip, type Position } from "../../ships/shipTravel.ts"

export type MoveShipOrderFinalizationContext = {
  ship: Ship | undefined
  destination: Position | undefined
  credits: Credits
  committedOrders: readonly Order[]
}
export type MoveShipOrderValidationError = Enumify<typeof MoveShipOrderValidationError>
export const MoveShipOrderValidationError = {
  SHIP_NOT_FOUND: "SHIP_NOT_FOUND",
  SHIP_NOT_OWNED: "SHIP_NOT_OWNED",
  SHIP_UNAVAILABLE: "SHIP_UNAVAILABLE",
  SHIP_ALREADY_ORDERED: "SHIP_ALREADY_ORDERED",
  INVALID_DESTINATION: "INVALID_DESTINATION",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
} as const

export function finalizeMoveShipOrder(
  draft: DraftOrderOfType<typeof OrderType.MOVE_SHIP>,
  { ship, destination, credits, committedOrders }: MoveShipOrderFinalizationContext,
): Result<Order, MoveShipOrderValidationError> {
  if (ship?.id !== draft.shipId) {
    return Result.Failure(MoveShipOrderValidationError.SHIP_NOT_FOUND)
  }
  if (ship.ownerPlayerId !== draft.playerId) {
    return Result.Failure(MoveShipOrderValidationError.SHIP_NOT_OWNED)
  }
  if (!canDepart(ship)) {
    return Result.Failure(MoveShipOrderValidationError.SHIP_UNAVAILABLE)
  }
  if (hasShipAction(committedOrders, ship)) {
    return Result.Failure(MoveShipOrderValidationError.SHIP_ALREADY_ORDERED)
  }
  if (!isDestination(destination, ship.navigation.at, draft.destination)) {
    return Result.Failure(MoveShipOrderValidationError.INVALID_DESTINATION)
  }

  const { cost } = estimateTrip(ship, destination)
  if (cost > committedOrders.reduce<number>((available, order) => available - order.cost, credits)) {
    return Result.Failure(MoveShipOrderValidationError.INSUFFICIENT_CREDITS)
  }
  return Result.Success({ ...draft, id: OrderId.create(), cost })
}

function canDepart(ship: Ship): ship is Ship & { navigation: Extract<Ship["navigation"], { type: typeof NavigationStateType.STATIONED }> } {
  return ship.navigation.type === NavigationStateType.STATIONED && ShipTraits[ship.type].abilities.includes(ShipAbility.MOVE)
}

function hasShipAction(orders: readonly Order[], ship: Ship): boolean {
  return orders.some((order) => "shipId" in order && order.shipId === ship.id)
}

function isDestination(position: Position | undefined, station: BodyRef, target: BodyRef): position is Position {
  return position !== undefined && BodyRef.id(station) !== BodyRef.id(target)
}
