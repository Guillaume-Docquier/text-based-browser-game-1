import { type Enumify, Result } from "@guillaume-docquier/tools-ts"
import type { DraftOrderOfType } from "#shared/domain/orders/DraftOrder.ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import { getShipForOrder } from "./getShipForOrder.ts"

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
  SHIP_ALREADY_ORDERED: "SHIP_ALREADY_ORDERED",
  SHIP_MISSING_ABILITY: "SHIP_MISSING_ABILITY",
  SHIP_NOT_AT_PLANET: "SHIP_NOT_AT_PLANET",
  PLANET_ALREADY_CLAIMED: "PLANET_ALREADY_CLAIMED",
} as const

export function finalizeClaimPlanetOrderSubmission(
  draft: DraftOrderOfType<typeof OrderType.CLAIM_PLANET>,
  context: ClaimPlanetOrderSubmissionContext,
): Result<OrderOfType<typeof OrderType.CLAIM_PLANET>, ClaimPlanetOrderSubmissionError> {
  const result = getShipForOrder(draft, context)
  if (Result.isFailure(result)) {
    return result
  }

  const ship = result.value
  if (!ShipRules.canClaimPlanet(ship)) {
    return Result.Failure(
      ship.navigation.at.type === BodyRefType.STAR
        ? ClaimPlanetOrderSubmissionError.SHIP_NOT_AT_PLANET
        : ClaimPlanetOrderSubmissionError.SHIP_MISSING_ABILITY,
    )
  }
  if (context.planet?.id !== ship.navigation.at.planetId) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_NOT_AT_PLANET)
  }
  if (context.planet.ownerPlayerId !== null) {
    return Result.Failure(ClaimPlanetOrderSubmissionError.PLANET_ALREADY_CLAIMED)
  }

  return Result.Success({ ...draft, id: OrderId.create(), cost: CreditRules.cost(0) })
}
