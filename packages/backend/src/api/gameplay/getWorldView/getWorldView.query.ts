import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { z } from "zod"

export type GetWorldViewQuery = z.infer<typeof GetWorldViewQuerySchema>
export const GetWorldViewQuerySchema = z.object({
  gameId: GameIdSchema,
})
