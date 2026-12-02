import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"
export const ReleaseItemsErrorResponses = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "Planning has closed for this turn." },
  SELECTION_UNAVAILABLE: {
    code: "CONFLICT",
    message: "Choose uncommitted items in the private drop-off of a colony you own.",
  },
  ORDER_NOT_FOUND: { code: "NOT_FOUND", message: "The release is no longer in your plan." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "The release plan could not be updated." },
} satisfies Record<string, TrpcErrorResponse>
export type ReleaseItemsError = keyof typeof ReleaseItemsErrorResponses
export class ReleaseItemsRollbackError extends TransactionRollbackError {
  public readonly code: ReleaseItemsError
  public constructor(code: ReleaseItemsError) {
    super(code)
    this.code = code
    this.name = "ReleaseItemsRollbackError"
  }
}
