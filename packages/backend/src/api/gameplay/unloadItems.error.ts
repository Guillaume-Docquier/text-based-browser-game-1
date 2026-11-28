import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"
export const UnloadItemsErrorResponses = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "Planning has closed for this turn." },
  SELECTION_UNAVAILABLE: {
    code: "CONFLICT",
    message: "Choose items aboard this available ship and an eligible destination pile.",
  },
  ORDER_NOT_FOUND: { code: "NOT_FOUND", message: "The unload is no longer in your plan." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "The unload plan could not be updated." },
} satisfies Record<string, TrpcErrorResponse>
export type UnloadItemsError = keyof typeof UnloadItemsErrorResponses
export class UnloadItemsRollbackError extends TransactionRollbackError {
  public readonly code: UnloadItemsError
  public constructor(code: UnloadItemsError) {
    super(code)
    this.code = code
    this.name = "UnloadItemsRollbackError"
  }
}
