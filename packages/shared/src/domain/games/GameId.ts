import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"

export type GameId = Branded<"GameId", number>
export const GameIdSchema = z.number().transform(branded<GameId>)
export const GameId = {
  create: (gameId: number): GameId => typedParse(GameIdSchema, gameId),
}
