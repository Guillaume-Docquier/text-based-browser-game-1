import type { Enumify } from "@guillaume-docquier/tools-ts"
import type { TrpcErrorResponse } from "#api/trpc.ts"
import { TransactionRollbackError } from "#lib/db/drizzle/TransactionRollbackError.ts"

export type SubmitOrderError = Enumify<typeof SubmitOrderError>
export const SubmitOrderError = {
  TURN_NOT_OPEN: "TURN_NOT_OPEN",
  PLAYER_READY: "PLAYER_READY",
  PLANET_DOES_NOT_EXIST: "PLANET_DOES_NOT_EXIST",
  PLANET_NOT_OWNED: "PLANET_NOT_OWNED",
  AREA_DOES_NOT_EXIST: "AREA_DOES_NOT_EXIST",
  AREA_ALREADY_IN_USE: "AREA_ALREADY_IN_USE",
  INSUFFICIENT_CONSTRUCTION_CAPACITY: "INSUFFICIENT_CONSTRUCTION_CAPACITY",
  BUILDING_NOT_FOUND: "BUILDING_NOT_FOUND",
  CANNOT_BUILD_SHIPS: "CANNOT_BUILD_SHIPS",
  SHIPYARD_ALREADY_ORDERED: "SHIPYARD_ALREADY_ORDERED",
  SHIP_NOT_FOUND: "SHIP_NOT_FOUND",
  SHIP_NOT_OWNED: "SHIP_NOT_OWNED",
  SHIP_MISSING_ABILITY: "SHIP_MISSING_ABILITY",
  SHIP_IN_TRANSIT: "SHIP_IN_TRANSIT",
  SHIP_NOT_AT_PLANET: "SHIP_NOT_AT_PLANET",
  PLANET_ALREADY_CLAIMED: "PLANET_ALREADY_CLAIMED",
  INVALID_DESTINATION: "INVALID_DESTINATION",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
  INVALID_INVENTORIES: "INVALID_INVENTORIES",
  UNAVAILABLE_RESOURCES: "UNAVAILABLE_RESOURCES",
  INSUFFICIENT_CARGO_SPACE: "INSUFFICIENT_CARGO_SPACE",
  SHIP_IS_CLAIMING_PLANET: "SHIP_IS_CLAIMING_PLANET",
  SHIP_IS_DEPARTING: "SHIP_IS_DEPARTING",
  UNKNOWN: "UNKNOWN",
} as const

export const SubmitOrderErrorResponses: Record<SubmitOrderError, TrpcErrorResponse> = {
  [SubmitOrderError.TURN_NOT_OPEN]: { code: "CONFLICT", message: "The turn is not open." },
  [SubmitOrderError.PLAYER_READY]: { code: "CONFLICT", message: "Cancel readiness before changing orders." },
  [SubmitOrderError.PLANET_DOES_NOT_EXIST]: { code: "BAD_REQUEST", message: "This planet does not exist." },
  [SubmitOrderError.PLANET_NOT_OWNED]: { code: "BAD_REQUEST", message: "You must own the planet before building on it." },
  [SubmitOrderError.AREA_DOES_NOT_EXIST]: { code: "BAD_REQUEST", message: "The area does not exist." },
  [SubmitOrderError.AREA_ALREADY_IN_USE]: { code: "BAD_REQUEST", message: "The area is already in use." },
  [SubmitOrderError.INSUFFICIENT_CONSTRUCTION_CAPACITY]: {
    code: "BAD_REQUEST",
    message: "This planet does not have enough construction capacity to build this structure.",
  },
  [SubmitOrderError.INSUFFICIENT_CREDITS]: { code: "BAD_REQUEST", message: "You do not have enough credits for this order." },
  [SubmitOrderError.BUILDING_NOT_FOUND]: { code: "BAD_REQUEST", message: "This building does not exist." },
  [SubmitOrderError.CANNOT_BUILD_SHIPS]: { code: "BAD_REQUEST", message: "This building cannot build ships." },
  [SubmitOrderError.SHIPYARD_ALREADY_ORDERED]: { code: "BAD_REQUEST", message: "This Shipyard already has a build order." },
  [SubmitOrderError.SHIP_NOT_FOUND]: { code: "BAD_REQUEST", message: "This ship does not exist." },
  [SubmitOrderError.SHIP_NOT_OWNED]: { code: "BAD_REQUEST", message: "You must own this ship to give it orders." },
  [SubmitOrderError.SHIP_MISSING_ABILITY]: { code: "BAD_REQUEST", message: "This ship does not have the required ability." },
  [SubmitOrderError.SHIP_IN_TRANSIT]: { code: "BAD_REQUEST", message: "This ship is in transit." },
  [SubmitOrderError.SHIP_NOT_AT_PLANET]: { code: "BAD_REQUEST", message: "This ship must be stationed at a planet." },
  [SubmitOrderError.PLANET_ALREADY_CLAIMED]: { code: "BAD_REQUEST", message: "This planet already belongs to a player." },
  [SubmitOrderError.INVALID_DESTINATION]: { code: "BAD_REQUEST", message: "Choose another star or planet in this game." },
  [SubmitOrderError.INVALID_INVENTORIES]: { code: "BAD_REQUEST", message: "Choose two different inventories you own at the same planet." },
  [SubmitOrderError.UNAVAILABLE_RESOURCES]: {
    code: "BAD_REQUEST",
    message: "Select distinct available resources from the source inventory.",
  },
  [SubmitOrderError.INSUFFICIENT_CARGO_SPACE]: { code: "BAD_REQUEST", message: "The recipient has too few cargo slots." },
  [SubmitOrderError.SHIP_IS_CLAIMING_PLANET]: { code: "BAD_REQUEST", message: "The ship is busy claiming a planet." },
  [SubmitOrderError.SHIP_IS_DEPARTING]: { code: "BAD_REQUEST", message: "The ship is busy departing." },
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
