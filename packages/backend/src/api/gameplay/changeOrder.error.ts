import { type Enumify, type Logger, Result } from "@guillaume-docquier/tools-ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type ChangeOrderError = Enumify<typeof ChangeOrderError>
export const ChangeOrderError = {
  TURN_NOT_OPEN: "TURN_NOT_OPEN",
  PLAYER_READY: "PLAYER_READY",
  ORDER_NOT_FOUND: "ORDER_NOT_FOUND",
  UNKNOWN: "UNKNOWN",
} as const

export const ChangeOrderErrorResponses: Record<ChangeOrderError, TrpcErrorResponse> = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "The turn is not open." },
  PLAYER_READY: { code: "CONFLICT", message: "Cancel readiness before changing orders." },
  ORDER_NOT_FOUND: { code: "NOT_FOUND", message: "Order not found." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "Orders could not be changed." },
}

export class ChangeOrderRollbackError extends TransactionRollbackError {
  public readonly code: ChangeOrderError
  public constructor(code: ChangeOrderError) {
    super(code)
    this.code = code
    this.name = "ChangeOrderRollbackError"
  }
}

export function changeOrderResult<T>(result: Result<T, Error>, logger: Logger): Result<T, ChangeOrderError> {
  if (Result.isSuccess(result)) {
    return result
  }
  if (result.error instanceof ChangeOrderRollbackError) {
    return Result.Failure(result.error.code)
  }
  logger.error("Could not change orders", { error: result.error })
  return Result.Failure(ChangeOrderError.UNKNOWN)
}
