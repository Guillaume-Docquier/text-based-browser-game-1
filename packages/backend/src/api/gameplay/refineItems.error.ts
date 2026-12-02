import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"
export const RefineItemsErrorResponses = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "Planning has closed for this turn." },
  SELECTION_UNAVAILABLE: {
    code: "CONFLICT",
    message: "Choose an available refinery and four uncommitted metals in its colony’s private drop-off.",
  },
  ORDER_NOT_FOUND: { code: "NOT_FOUND", message: "The refinement is no longer in your plan." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "The refinement plan could not be updated." },
} satisfies Record<string, TrpcErrorResponse>
export type RefineItemsError = keyof typeof RefineItemsErrorResponses
export class RefineItemsRollbackError extends TransactionRollbackError {
  public readonly code: RefineItemsError
  public constructor(code: RefineItemsError) {
    super(code)
    this.code = code
    this.name = "RefineItemsRollbackError"
  }
}
