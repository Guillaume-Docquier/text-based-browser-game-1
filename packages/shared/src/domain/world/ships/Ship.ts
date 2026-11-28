import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { StarIdSchema } from "#shared/domain/world/stars/StarId.ts"
import { shipDepartureSpeed, TripSchema } from "./travel.ts"

export type ShipId = Branded<"ShipId", string>
export const ShipIdSchema = z
  .string()
  .min(1)
  .transform(branded<ShipId>)
export const ShipType = { TRANSPORT: "TRANSPORT", SCOUT: "SCOUT", COLONY_SHIP: "COLONY_SHIP" } as const
export type ShipType = (typeof ShipType)[keyof typeof ShipType]

export const SHIP_NAMES = { TRANSPORT: "Transport", SCOUT: "Scout", COLONY_SHIP: "Colony ship" } satisfies Record<ShipType, string>
export const SHIP_ID_PREFIX = { TRANSPORT: "T", SCOUT: "S", COLONY_SHIP: "C" } satisfies Record<ShipType, string>

export const ShipSchema = z.object({
  id: ShipIdSchema,
  type: z.enum(ShipType),
  ownerPlayerId: PlayerIdSchema,
  planetId: PlanetIdSchema.nullable(),
  starId: StarIdSchema.nullable(),
  trip: TripSchema.nullable(),
})
export type Ship = z.infer<typeof ShipSchema>

export const SHIP_TEMPLATES = {
  [ShipType.TRANSPORT]: { type: ShipType.TRANSPORT, thrust: 64, emptyMass: 4, cargoSize: 4 },
  [ShipType.SCOUT]: { type: ShipType.SCOUT, thrust: 16, emptyMass: 0.25, cargoSize: 1 },
  [ShipType.COLONY_SHIP]: { type: ShipType.COLONY_SHIP, thrust: 64, emptyMass: 4, cargoSize: 0 },
} as const
export type ShipProfile = (typeof SHIP_TEMPLATES)[ShipType] & { currentSpeed: number; occupiedSlots: number }
export function inspectShip(type: ShipType, cargoMasses: readonly number[]): ShipProfile {
  const template = SHIP_TEMPLATES[type]
  return { ...template, currentSpeed: shipDepartureSpeed(template, cargoMasses), occupiedSlots: cargoMasses.length }
}
