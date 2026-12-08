import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { StarIdSchema } from "#shared/domain/world/stars/StarId.ts"
import { TripSchema } from "./travel.ts"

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
