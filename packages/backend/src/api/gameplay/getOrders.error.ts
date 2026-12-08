import type { Enumify } from "@guillaume-docquier/tools-ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"

export type GetOrdersError = Enumify<typeof GetOrdersError>
export const GetOrdersError = {
  TURN_NOT_FOUND: "TURN_NOT_FOUND",
  UNKNOWN: "UNKNOWN",
} as const

export const GetOrdersErrorResponses: Record<GetOrdersError, TrpcErrorResponse> = {
  [GetOrdersError.TURN_NOT_FOUND]: { code: "NOT_FOUND", message: "No turn found for this game." },
  [GetOrdersError.UNKNOWN]: { code: "INTERNAL_SERVER_ERROR", message: "Orders could not be loaded." },
}
