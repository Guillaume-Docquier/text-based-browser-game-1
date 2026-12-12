import type { Enumify } from "@guillaume-docquier/tools-ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type SubmitOrderError = Enumify<typeof SubmitOrderError>
export const SubmitOrderError = {
  INVALID_CONSTRUCTION: "INVALID_CONSTRUCTION",
  TURN_NOT_OPEN: "TURN_NOT_OPEN",
  PLAYER_READY: "PLAYER_READY",
  UNKNOWN: "UNKNOWN",
} as const

export const SubmitOrderErrorResponses: Record<SubmitOrderError, TrpcErrorResponse> = {
  [SubmitOrderError.INVALID_CONSTRUCTION]: { code: "BAD_REQUEST", message: "This construction order cannot be placed." },
  [SubmitOrderError.TURN_NOT_OPEN]: { code: "CONFLICT", message: "The turn is not open." },
  [SubmitOrderError.PLAYER_READY]: { code: "CONFLICT", message: "Cancel readiness before changing orders." },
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
