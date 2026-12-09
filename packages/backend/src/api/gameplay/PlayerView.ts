import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { PlayerColorSchema } from "shared/domain/players/PlayerColor.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { BuildingSchema } from "shared/domain/world/buildings/Building.ts"
import { GalaxySchema } from "shared/domain/world/Galaxy.ts"
import { CreditsSchema } from "shared/turn-planning/credits/Credits.ts"
import { z } from "zod"

export type PlayerViewPlayer = z.infer<typeof PlayerViewPlayerSchema>
export const PlayerViewPlayerSchema = z.object({
  id: PlayerIdSchema,
  color: PlayerColorSchema,
  credits: CreditsSchema,
})

export type PlayerViewOpponent = z.infer<typeof PlayerViewOpponentSchema>
export const PlayerViewOpponentSchema = z.object({
  id: PlayerIdSchema,
  color: PlayerColorSchema,
})

export type PlayerView = z.infer<typeof PlayerViewSchema>
export const PlayerViewSchema = z.object({
  gameId: GameIdSchema,
  player: PlayerViewPlayerSchema,
  opponents: z.record(PlayerIdSchema, PlayerViewOpponentSchema),
  galaxy: GalaxySchema,
  buildings: z.array(BuildingSchema),
  turn: TurnNumberSchema,
})
