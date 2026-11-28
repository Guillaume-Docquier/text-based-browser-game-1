import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"
export const ClaimPlanetErrorResponses = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "Planning has closed for this turn." },
  CLAIM_UNAVAILABLE: {
    code: "CONFLICT",
    message: "Choose an available colony ship stationed at an unclaimed planet with no claim of your own.",
  },
  ORDER_NOT_FOUND: { code: "NOT_FOUND", message: "The claim is no longer in your plan." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "The claim plan could not be updated." },
} satisfies Record<string, TrpcErrorResponse>
export type ClaimPlanetError = keyof typeof ClaimPlanetErrorResponses
export class ClaimPlanetRollbackError extends TransactionRollbackError {
  public readonly code: ClaimPlanetError
  public constructor(code: ClaimPlanetError) {
    super(code)
    this.code = code
    this.name = "ClaimPlanetRollbackError"
  }
}
