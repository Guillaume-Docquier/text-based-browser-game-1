import { type Enumify, Result, type XY } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Credits } from "#shared/domain/players/Credits.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { calculateMoveShipOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateMoveShipOrderCost.ts"
import { ShipAbility, ShipTraits } from "../../ships/ShipTraits.ts"

export type MoveShipOrderFinalizationContext = {
  ship: Ship | undefined
  destination: XY | undefined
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

  const cost = calculateMoveShipOrderCost(ship, destination)
  if (cost > committedOrders.reduce<number>((available, order) => available - order.cost, credits)) {
    return Result.Failure(MoveShipOrderValidationError.INSUFFICIENT_CREDITS)
  }
  return Result.Success({ ...draft, id: OrderId.create(), cost })
}

function canDepart(ship: Ship): ship is Ship & { navigation: Extract<Ship["navigation"], { type: typeof NavigationStateType.STATIONED }> } {
  return ship.navigation.type === NavigationStateType.STATIONED && ShipTraits[ship.type].abilities.includes(ShipAbility.MOVE)
}

function hasShipAction(orders: readonly Order[], ship: Ship): boolean {
  return orders.some((order) => isShipAction(order, ship.id))
}

function isDestination(position: XY | undefined, station: BodyRef, target: BodyRef): position is XY {
  return position !== undefined && BodyRef.id(station) !== BodyRef.id(target)
}

// CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
function isShipAction(order: Order, shipId: ShipId): boolean {
  switch (order.type) {
    case OrderType.MOVE_SHIP:
    case OrderType.CLAIM_PLANET:
    case OrderType.LOAD_CARGO:
    case OrderType.UNLOAD_CARGO:
      return order.shipId === shipId
    case OrderType.BUILD_STRUCTURE:
    case OrderType.BUILD_SHIP:
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      return false
  }
}
