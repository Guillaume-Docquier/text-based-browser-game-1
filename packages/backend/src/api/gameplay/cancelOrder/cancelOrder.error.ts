import type { Enumify } from "@guillaume-docquier/tools-ts"
import { TransferCargoOrderCancellationError } from "shared/game-rules/orders/cancellation-validators/validateTransferCargoOrderCancellation.ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type CancelOrderError = Enumify<typeof CancelOrderError>
export const CancelOrderError = {
  ...TransferCargoOrderCancellationError,
  TURN_NOT_OPEN: "TURN_NOT_OPEN",
  PLAYER_READY: "PLAYER_READY",
  UNKNOWN: "UNKNOWN",
} as const

export const CancelOrderErrorResponses: Record<CancelOrderError, TrpcErrorResponse> = {
  [CancelOrderError.TURN_NOT_OPEN]: { code: "CONFLICT", message: "The turn is not open." },
  [CancelOrderError.PLAYER_READY]: { code: "CONFLICT", message: "Cancel readiness before changing orders." },
  [CancelOrderError.SOURCE_WOULD_OVERFLOW]: {
    code: "CONFLICT",
    message: "This would overfill the source ship. Cancel an incoming transfer first.",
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
