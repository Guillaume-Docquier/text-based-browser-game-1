import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { BuildingIdSchema } from "shared/domain/world/buildings/Building.ts"
import { ItemIdSchema } from "shared/domain/world/Item.ts"
import { PlanetIdSchema } from "shared/domain/world/planets/PlanetId.ts"
import { ALLOY_RECIPE } from "shared/domain/world/refiningRecipe.ts"
import { OutputOwnershipSchema } from "shared/domain/world/warehouse.ts"
import { z } from "zod"
const target = z.object({ gameId: z.coerce.number().pipe(GameIdSchema), turn: z.int().positive() })
export const RefineItemsCommandSchema = z.discriminatedUnion("action", [
  target.extend({
    action: z.literal("submit"),
    refineryId: BuildingIdSchema,
    output: OutputOwnershipSchema.default("owner"),
    itemIds: z.array(ItemIdSchema).length(ALLOY_RECIPE.inputCount),
    planetId: PlanetIdSchema,
  }),
  target.extend({ action: z.literal("cancel"), orderId: z.uuid() }),
])
export type RefineItemsCommand = z.infer<typeof RefineItemsCommandSchema>
