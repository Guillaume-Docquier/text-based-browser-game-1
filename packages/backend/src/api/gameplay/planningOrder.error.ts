import type { OrderProblem } from "shared/domain/orders/orderRules.ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type PlanningOrderError = OrderProblem | "ORDER_NOT_FOUND" | "TURN_NOT_OPEN" | "UNKNOWN"

export const OrderErrorResponses = {
  TURN_NOT_OPEN: { code: "CONFLICT", message: "Planning has closed for this turn." },
  ORDER_NOT_FOUND: { code: "NOT_FOUND", message: "This order is no longer in your plan." },
  SHIP_UNAVAILABLE: { code: "CONFLICT", message: "Select a stationed ship you own." },
  BUILDING_UNAVAILABLE: { code: "FORBIDDEN", message: "Select a building you own that grants this action." },
  CHOICE_UNAVAILABLE: { code: "BAD_REQUEST", message: "Select an option this building offers." },
  DESTINATION_UNAVAILABLE: { code: "BAD_REQUEST", message: "Choose a different star or planet in this game." },
  SITE_UNAVAILABLE: { code: "CONFLICT", message: "Select an empty surface hex." },
  CLAIM_UNAVAILABLE: { code: "CONFLICT", message: "Select a colony ship you own at an unclaimed planet." },
  SHIP_RESERVED: { code: "CONFLICT", message: "This ship already has an order." },
  BUILDING_RESERVED: { code: "CONFLICT", message: "This building already has an order." },
  SITE_RESERVED: { code: "CONFLICT", message: "Another order reserves this hex." },
  INSUFFICIENT_CREDITS: { code: "CONFLICT", message: "Available credits do not cover this order." },
  INVENTORY_UNAVAILABLE: { code: "CONFLICT", message: "This inventory action is unavailable." },
  ITEM_UNAVAILABLE: { code: "CONFLICT", message: "Select items available for this action." },
  ITEM_COUNT: { code: "BAD_REQUEST", message: "Select the required number of distinct items." },
  OUTPUT_UNAVAILABLE: { code: "BAD_REQUEST", message: "Choose an available output setting." },
  ITEM_RESERVED: { code: "CONFLICT", message: "Another order reserves one of these items." },
  UNKNOWN: { code: "INTERNAL_SERVER_ERROR", message: "The order could not be updated." },
} satisfies Record<PlanningOrderError, TrpcErrorResponse>

export class PlanningOrderRollbackError extends TransactionRollbackError {
  public readonly code: PlanningOrderError
  public constructor(code: PlanningOrderError) {
    super(code)
    this.name = "PlanningOrderRollbackError"
    this.code = code
  }
}
