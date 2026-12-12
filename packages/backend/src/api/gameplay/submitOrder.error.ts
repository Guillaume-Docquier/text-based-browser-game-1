import type { Enumify } from "@guillaume-docquier/tools-ts"
import { BuildOrderError } from "shared/game-rules/buildings/buildOrderRules.ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type SubmitOrderError = Enumify<typeof SubmitOrderError>
export const SubmitOrderError = {
  ...BuildOrderError,
  TURN_NOT_OPEN: "TURN_NOT_OPEN",
  PLAYER_READY: "PLAYER_READY",
  UNKNOWN: "UNKNOWN",
} as const

export const SubmitOrderErrorResponses: Record<SubmitOrderError, TrpcErrorResponse> = {
  [SubmitOrderError.TURN_NOT_OPEN]: { code: "CONFLICT", message: "The turn is not open." },
  [SubmitOrderError.PLAYER_READY]: { code: "CONFLICT", message: "Cancel readiness before changing orders." },
  [SubmitOrderError.BUILDING_NOT_BUILDABLE]: { code: "BAD_REQUEST", message: "This building cannot be constructed." },
  [SubmitOrderError.PLANET_NOT_OWNED]: { code: "FORBIDDEN", message: "You do not own this planet." },
  [SubmitOrderError.AREA_NOT_AVAILABLE]: { code: "CONFLICT", message: "This area is unavailable for construction." },
  [SubmitOrderError.NO_CONSTRUCTION_CAPACITY]: { code: "CONFLICT", message: "You have used all construction capacity on this planet." },
  [SubmitOrderError.INSUFFICIENT_CREDITS]: { code: "CONFLICT", message: "You do not have enough available credits." },
  [SubmitOrderError.UNKNOWN]: { code: "INTERNAL_SERVER_ERROR", message: "Orders could not be changed." },
}

export class SubmitOrderRollbackError extends TransactionRollbackError {
  public readonly code: SubmitOrderError

  public constructor(code: SubmitOrderError) {
    super(code)
    this.name = "SubmitOrderRollbackError"
    this.code = code
  }
}
