import { type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import type { Stationed } from "#shared/domain/world/ships/NavigationState.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"

type ShipOrderSubmissionContext = {
  ship: Ship | undefined
  committedOrders: readonly Order[]
}

type ShipOrderSubmissionError = Enumify<typeof ShipOrderSubmissionError>
const ShipOrderSubmissionError = {
  SHIP_NOT_FOUND: "SHIP_NOT_FOUND",
  SHIP_NOT_OWNED: "SHIP_NOT_OWNED",
  SHIP_IN_TRANSIT: "SHIP_IN_TRANSIT",
  SHIP_ALREADY_ORDERED: "SHIP_ALREADY_ORDERED",
} as const

export function getShipForOrder(
  draft: DraftOrderOfType<typeof OrderType.MOVE_SHIP | typeof OrderType.CLAIM_PLANET>,
  { ship, committedOrders }: ShipOrderSubmissionContext,
): Result<Ship & { navigation: Stationed }, ShipOrderSubmissionError> {
  if (ship?.id !== draft.shipId) {
    return Result.Failure(ShipOrderSubmissionError.SHIP_NOT_FOUND)
  }
  if (ship.ownerPlayerId !== draft.playerId) {
    return Result.Failure(ShipOrderSubmissionError.SHIP_NOT_OWNED)
  }
  if (!ShipRules.isStationed(ship)) {
    return Result.Failure(ShipOrderSubmissionError.SHIP_IN_TRANSIT)
  }
  if (ShipRules.hasOrder(ship.id, committedOrders)) {
    return Result.Failure(ShipOrderSubmissionError.SHIP_ALREADY_ORDERED)
  }
  return Result.Success(ship)
}
