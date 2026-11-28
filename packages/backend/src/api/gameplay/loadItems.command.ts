import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { ItemIdSchema } from "shared/domain/world/Item.ts"
import { PlanetIdSchema } from "shared/domain/world/planets/PlanetId.ts"
import { ShipIdSchema } from "shared/domain/world/ships/Ship.ts"
import { z } from "zod"
const target = z.object({ gameId: z.coerce.number().pipe(GameIdSchema), turn: z.int().positive() })
export const LoadItemsCommandSchema = z.discriminatedUnion("action", [
  target.extend({ action: z.literal("submit"), shipId: ShipIdSchema, itemIds: z.array(ItemIdSchema).min(1), planetId: PlanetIdSchema }),
  target.extend({ action: z.literal("cancel"), orderId: z.uuid() }),
])
export type LoadItemsCommand = z.infer<typeof LoadItemsCommandSchema>
