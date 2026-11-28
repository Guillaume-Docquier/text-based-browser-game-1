import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { BuildingIdSchema } from "shared/domain/world/buildings/Building.ts"
import { PileSchema } from "shared/domain/world/Item.ts"
import { z } from "zod"
export const SetMineOutputCommandSchema = z.object({
  gameId: z.coerce.number().pipe(GameIdSchema),
  turn: z.int().positive(),
  mineId: BuildingIdSchema,
  pile: PileSchema,
})
export type SetMineOutputCommand = z.infer<typeof SetMineOutputCommandSchema>
