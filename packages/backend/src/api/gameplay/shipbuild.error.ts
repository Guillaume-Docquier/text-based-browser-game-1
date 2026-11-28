import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export const ShipbuildErrorResponses = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "Planning has closed for this turn." },
  NO_SHIPYARD: { code: "FORBIDDEN", message: "Select a shipyard on a planet you own." },
  YARD_RESERVED: { code: "CONFLICT", message: "This shipyard already has an order." },
  INSUFFICIENT_CREDITS: { code: "CONFLICT", message: "Available credits do not cover this shipbuild." },
  ORDER_NOT_FOUND: { code: "NOT_FOUND", message: "The shipbuild order is no longer in your plan." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "The shipbuild plan could not be updated." },
} satisfies Record<string, TrpcErrorResponse>
export type ShipbuildError = keyof typeof ShipbuildErrorResponses

export class ShipbuildRollbackError extends TransactionRollbackError {
  public readonly code: ShipbuildError
  public constructor(code: ShipbuildError) {
    super(code)
    this.code = code
    this.name = "ShipbuildRollbackError"
  }
}
