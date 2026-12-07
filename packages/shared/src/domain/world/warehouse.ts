import { z } from "zod"
import { PlayerIdSchema, type PlayerId } from "../players/PlayerId.ts"
import { ItemSchema, type ItemId } from "./Item.ts"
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
export type ItemTransfer = {
  type: "transferItem"
  itemId: ItemId
  from: ItemLocation
  to: ItemLocation
  ownerPlayerId: PlayerId | null
  delivery?: { turn: number; playerId: PlayerId }
  claim?: { type: "item"; itemId: ItemId }
}
export type InventoryEffect = ItemTransfer | { type: "refineItems"; itemIds: ItemId[]; item: Extract<LocatedItem, { type: "ALLOY" }> }

export function outputOwner(output: OutputOwnership, playerId: PlayerId): PlayerId | null {
  return output === "owner" ? playerId : null
}
