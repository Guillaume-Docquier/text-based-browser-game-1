import { type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { AbilityType } from "#shared/domain/world/ships/abilities/AbilityType.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"
import { ShipOrders } from "#shared/game-rules/orders/submission-finalizers/ShipOrders.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"

export type ClaimPlanetOrderSubmissionContext = {
  ship: Ship | undefined
  committedOrders: readonly Order[]
  planet: Pick<Planet, "id" | "ownerPlayerId"> | undefined
}

export type ClaimPlanetOrderSubmissionError = Enumify<typeof ClaimPlanetOrderSubmissionError>
export const ClaimPlanetOrderSubmissionError = {
  SHIP_NOT_FOUND: "SHIP_NOT_FOUND",
  SHIP_NOT_OWNED: "SHIP_NOT_OWNED",
  SHIP_IN_TRANSIT: "SHIP_IN_TRANSIT",
  SHIP_MISSING_ABILITY: "SHIP_MISSING_ABILITY",
  SHIP_NOT_AT_PLANET: "SHIP_NOT_AT_PLANET",
  PLANET_ALREADY_CLAIMED: "PLANET_ALREADY_CLAIMED",
  SHIP_IS_CLAIMING_PLANET: "SHIP_IS_CLAIMING_PLANET",
  SHIP_IS_DEPARTING: "SHIP_IS_DEPARTING",
} as const

export function finalizeClaimPlanetOrderSubmission(
  draft: DraftOrderOfType<typeof OrderType.CLAIM_PLANET>,
  context: ClaimPlanetOrderSubmissionContext,
): Result<OrderOfType<typeof OrderType.CLAIM_PLANET>, ClaimPlanetOrderSubmissionError> {
  if (context.ship?.id !== draft.shipId) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_NOT_FOUND)
  }
  if (context.ship.ownerPlayerId !== draft.playerId) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_NOT_OWNED)
  }
  if (!ShipRules.hasAbility(context.ship, AbilityType.CLAIM_PLANET)) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_MISSING_ABILITY)
  }
  if (!NavigationState.isStationed(context.ship.navigation)) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_IN_TRANSIT)
  }
  if (context.planet?.id !== BodyRef.id(context.ship.navigation.at)) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_NOT_AT_PLANET)
  }
  if (context.planet.ownerPlayerId !== null) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.PLANET_ALREADY_CLAIMED)
  }
  if (ShipOrders.hasClaimPlanetOrder(context.ship.id, context.committedOrders)) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_IS_CLAIMING_PLANET)
  }
  if (ShipOrders.hasMoveOrder(context.ship.id, context.committedOrders)) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_IS_DEPARTING)
  }

  return Result.Success({ ...draft, id: OrderId.create(), cost: CreditRules.cost(0) })
}
