import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { PlayerSchema } from "shared/domain/players/Player.ts"
import { z } from "zod"

const GameConfigurationDetailsSchema = z.object({
  name: z.string(),
  nbSeats: z.number(),
  turnIntervalSeconds: z.number(),
})

const GameDetailsPlayerSchema = PlayerSchema.pick({ id: true, alias: true, color: true })
export type GameDetailsPlayer = z.infer<typeof GameDetailsPlayerSchema>

export type GameDetails = z.infer<typeof GameDetailsSchema>
export const GameDetailsSchema = z.object({
  id: GameIdSchema,
  configuration: GameConfigurationDetailsSchema,
  createdAt: z.date(),
  startedAt: z.date().nullable(),
  endedAt: z.date().nullable(),
  creator: GameDetailsPlayerSchema,
  players: z.array(GameDetailsPlayerSchema).readonly(),
  status: z.enum(GameStatus),
  canJoin: z.boolean(),
  canLeave: z.boolean(),
  canStart: z.boolean(),
  canOpen: z.boolean(),
})
