import { type Branded, branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { PlayerIdSchema } from "../players/PlayerId.ts"
import { PlanetIdSchema } from "./planets/PlanetId.ts"
export const Pile = { DROP_OFF: "DROP_OFF", PICKUP: "PICKUP" } as const
export const PileSchema = z.enum(Pile)
export type Pile = z.infer<typeof PileSchema>
export const ItemType = { METAL: "METAL" } as const
export type ItemId = Branded<"ItemId", string>
export const ItemIdSchema = z
  .string()
  .min(1)
  .transform(branded<ItemId>)
export const ItemSchema = z.object({
  id: ItemIdSchema,
  type: z.literal(ItemType.METAL),
  mass: z.literal(1),
  haulHistory: z.array(z.object({ turn: z.int().positive(), playerId: PlayerIdSchema, distance: z.number().positive() })),
  delivery: z.object({ turn: z.int().positive(), playerId: PlayerIdSchema }).optional(),
  producerPlayerId: PlayerIdSchema,
  producedTurn: z.int().positive(),
  originPlanetId: PlanetIdSchema,
  originSite: z.int().nonnegative(),
})
export type Item = z.infer<typeof ItemSchema>
export const StockpilesSchema = z.object({
  colonies: z.array(z.object({ planetId: PlanetIdSchema, dropOff: z.array(ItemSchema), pickup: z.array(ItemSchema) })),
  sun: z.object({ dropOff: z.array(ItemSchema) }),
})
