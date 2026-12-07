import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { ItemIdSchema } from "shared/domain/world/Item.ts"
import { ShipIdSchema } from "shared/domain/world/ships/Ship.ts"
import { BodyRefSchema } from "shared/domain/world/ships/travel.ts"
import { OutputOwnershipSchema } from "shared/domain/world/warehouse.ts"
import { z } from "zod"
const target = z.object({ gameId: z.coerce.number().pipe(GameIdSchema), turn: z.int().positive() })
export const UnloadItemsCommandSchema = z.discriminatedUnion("action", [
  target.extend({
    action: z.literal("submit"),
    shipId: ShipIdSchema,
    itemIds: z.array(ItemIdSchema).min(1),
    destination: BodyRefSchema,
    output: OutputOwnershipSchema,
  }),
  target.extend({ action: z.literal("cancel"), orderId: z.uuid() }),
])
export type UnloadItemsCommand = z.infer<typeof UnloadItemsCommandSchema>
