import type { Enumify } from "@guillaume-docquier/tools-ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type CancelOrderError = Enumify<typeof CancelOrderError>
export const CancelOrderError = {
  TURN_NOT_OPEN: "TURN_NOT_OPEN",
  PLAYER_READY: "PLAYER_READY",
  INSUFFICIENT_CARGO_SPACE: "INSUFFICIENT_CARGO_SPACE",
  UNKNOWN: "UNKNOWN",
} as const

export const CancelOrderErrorResponses: Record<CancelOrderError, TrpcErrorResponse> = {
  [CancelOrderError.TURN_NOT_OPEN]: { code: "CONFLICT", message: "The turn is not open." },
  [CancelOrderError.PLAYER_READY]: { code: "CONFLICT", message: "Cancel readiness before changing orders." },
  [CancelOrderError.INSUFFICIENT_CARGO_SPACE]: {
    code: "CONFLICT",
    message: "There is not enough cargo space for this, free up some cargo space first.",
  },
  [CancelOrderError.UNKNOWN]: { code: "INTERNAL_SERVER_ERROR", message: "Orders could not be changed." },
}

export class CancelOrderRollbackError extends TransactionRollbackError {
  public readonly code: CancelOrderError

  public constructor(code: CancelOrderError) {
    super(code)
    this.name = "CancelOrderRollbackError"
    this.code = code
  }
}
