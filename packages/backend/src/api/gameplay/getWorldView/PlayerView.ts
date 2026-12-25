import { CreditsSchema } from "shared/domain/players/Credits.ts"
import { PlayerColorSchema } from "shared/domain/players/PlayerColor.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { z } from "zod"

export type PlayerView = z.infer<typeof PlayerViewSchema>
export const PlayerViewSchema = z.object({
  id: PlayerIdSchema,
  color: PlayerColorSchema,
  credits: CreditsSchema,
})

export type OpponentView = z.infer<typeof OpponentViewSchema>
export const OpponentViewSchema = z.object({
  id: PlayerIdSchema,
  color: PlayerColorSchema,
})
