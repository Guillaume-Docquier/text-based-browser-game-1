import type { Enumify } from "@guillaume-docquier/tools-ts"
import { ConstructionError, ConstructionErrorMessages } from "shared/game-rules/buildings/ConstructionRules.ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type SubmitOrderError = Enumify<typeof SubmitOrderError>
export const SubmitOrderError = {
  ...ConstructionError,
  TURN_NOT_OPEN: "TURN_NOT_OPEN",
  PLAYER_READY: "PLAYER_READY",
  UNKNOWN: "UNKNOWN",
} as const

export const SubmitOrderErrorResponses: Record<SubmitOrderError, TrpcErrorResponse> = {
  [SubmitOrderError.BUILDING_NOT_BUILDABLE]: { code: "BAD_REQUEST", message: ConstructionErrorMessages.BUILDING_NOT_BUILDABLE },
  [SubmitOrderError.PLANET_NOT_OWNED]: { code: "BAD_REQUEST", message: ConstructionErrorMessages.PLANET_NOT_OWNED },
  [SubmitOrderError.INVALID_AREA]: { code: "BAD_REQUEST", message: ConstructionErrorMessages.INVALID_AREA },
  [SubmitOrderError.AREA_OCCUPIED]: { code: "BAD_REQUEST", message: ConstructionErrorMessages.AREA_OCCUPIED },
  [SubmitOrderError.CONSTRUCTION_CAPACITY_USED]: { code: "BAD_REQUEST", message: ConstructionErrorMessages.CONSTRUCTION_CAPACITY_USED },
  [SubmitOrderError.INSUFFICIENT_CREDITS]: { code: "BAD_REQUEST", message: ConstructionErrorMessages.INSUFFICIENT_CREDITS },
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
