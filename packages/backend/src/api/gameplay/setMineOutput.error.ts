import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"
export const SetMineOutputErrorResponses = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "Planning has closed for this turn." },
  MINE_UNAVAILABLE: { code: "FORBIDDEN", message: "Choose a mine on a planet you own." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "The mine output could not be saved." },
} satisfies Record<string, TrpcErrorResponse>
export type SetMineOutputError = keyof typeof SetMineOutputErrorResponses
export class SetMineOutputRollbackError extends TransactionRollbackError {
  public readonly code: SetMineOutputError
  public constructor(code: SetMineOutputError) {
    super(code)
    this.code = code
    this.name = "SetMineOutputRollbackError"
  }
}
