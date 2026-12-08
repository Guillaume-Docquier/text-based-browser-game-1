import { z } from "zod"
import { PlayerIdSchema } from "../players/PlayerId.ts"
import { ItemSchema } from "./Item.ts"
import { PlanetIdSchema } from "./planets/PlanetId.ts"
import { ShipIdSchema } from "./ships/Ship.ts"

export const OutputOwnershipSchema = z.enum(["owner", "public"])
export type OutputOwnership = z.infer<typeof OutputOwnershipSchema>
export const ItemLocationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("warehouse"), planetId: PlanetIdSchema }),
  z.object({ kind: z.literal("cargo"), shipId: ShipIdSchema }),
  z.object({ kind: z.literal("sun") }),
])
export type ItemLocation = z.infer<typeof ItemLocationSchema>
export const LocatedItemSchema = ItemSchema.and(z.object({ location: ItemLocationSchema, ownerPlayerId: PlayerIdSchema.nullable() }))
export type LocatedItem = z.infer<typeof LocatedItemSchema>
