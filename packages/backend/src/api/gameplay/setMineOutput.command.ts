import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { BuildingIdSchema } from "shared/domain/world/buildings/Building.ts"
import { OutputOwnershipSchema } from "shared/domain/world/warehouse.ts"
import { z } from "zod"
export const SetMineOutputCommandSchema = z.strictObject({
  gameId: z.coerce.number().pipe(GameIdSchema),
  turn: z.int().positive(),
  mineId: BuildingIdSchema,
  output: OutputOwnershipSchema,
})
export type SetMineOutputCommand = z.infer<typeof SetMineOutputCommandSchema>
