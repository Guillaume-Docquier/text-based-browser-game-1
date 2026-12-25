import type { Enumify } from "@guillaume-docquier/tools-ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type GetWorldViewError = Enumify<typeof GetWorldViewError>
export const GetWorldViewError = {
  TURN_NOT_FOUND: "TURN_NOT_FOUND",
  UNKNOWN: "UNKNOWN",
} as const

export const GetWorldViewErrorResponses: Record<GetWorldViewError, TrpcErrorResponse> = {
  [GetWorldViewError.TURN_NOT_FOUND]: { code: "NOT_FOUND", message: "No turn found for this game." },
  [GetWorldViewError.UNKNOWN]: { code: "INTERNAL_SERVER_ERROR", message: "World view could not be loaded." },
}

export class GetWorldViewRollbackError extends TransactionRollbackError {
  public readonly code: GetWorldViewError

  public constructor(code: GetWorldViewError) {
    super(code)

    this.name = "GetWorldViewRollbackError"
    this.code = code
  }
}
