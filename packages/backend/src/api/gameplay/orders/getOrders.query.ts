import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { z } from "zod"

export const GetOrdersQuerySchema = z.object({ gameId: GameIdSchema })
export type GetOrdersQuery = z.infer<typeof GetOrdersQuerySchema>
