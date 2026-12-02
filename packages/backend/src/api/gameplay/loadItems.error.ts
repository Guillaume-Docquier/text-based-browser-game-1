import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"
export const LoadItemsErrorResponses = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "Planning has closed for this turn." },
  SELECTION_UNAVAILABLE: {
    code: "CONFLICT",
    message: "Choose uncommitted items from eligible piles that fit this stationed ship.",
  },
  ORDER_NOT_FOUND: { code: "NOT_FOUND", message: "The load is no longer in your plan." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "The load plan could not be updated." },
} satisfies Record<string, TrpcErrorResponse>
export type LoadItemsError = keyof typeof LoadItemsErrorResponses
export class LoadItemsRollbackError extends TransactionRollbackError {
  public readonly code: LoadItemsError
  public constructor(code: LoadItemsError) {
    super(code)
    this.code = code
    this.name = "LoadItemsRollbackError"
  }
}
