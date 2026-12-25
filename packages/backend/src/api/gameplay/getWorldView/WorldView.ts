import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { z } from "zod"
import { BuildingViewSchema } from "./BuildingView.ts"
import { GalaxyViewSchema } from "./GalaxyView.ts"
import { OpponentViewSchema, PlayerViewSchema } from "./PlayerView.ts"
import { ShipViewSchema } from "./ShipView.ts"

export type WorldView = z.infer<typeof WorldViewSchema>
export const WorldViewSchema = z.object({
  gameId: GameIdSchema,
  turn: TurnNumberSchema,
  player: PlayerViewSchema,
  opponents: z.record(PlayerIdSchema, OpponentViewSchema),
  galaxy: GalaxyViewSchema,
  ships: z.array(ShipViewSchema),
  buildings: z.array(BuildingViewSchema),
})
