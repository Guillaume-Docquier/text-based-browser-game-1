import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { CreditsSchema } from "shared/domain/players/Credits.ts"
import { PlayerColorSchema } from "shared/domain/players/PlayerColor.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { BuildingSchema } from "shared/domain/world/buildings/Building.ts"
import { PlanetSchema } from "shared/domain/world/planets/Planet.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipSchema } from "shared/domain/world/ships/Ship.ts"
import { StarSchema } from "shared/domain/world/stars/Star.ts"
import { StarIdSchema } from "shared/domain/world/stars/StarId.ts"
import { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"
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

const known = {
  state: z.literal([ObservationState.VISIBLE, ObservationState.EXPLORED]),
  observedTurn: TurnNumberSchema,
}
const unknown = { state: z.literal(ObservationState.UNKNOWN) }

const StarViewSchema = z.discriminatedUnion("state", [
  StarSchema.pick({ id: true, coordinates: true, x: true, y: true }).extend(unknown),
  StarSchema.extend(known),
])

const PlanetViewSchema = z.discriminatedUnion("state", [
  PlanetSchema.pick({ id: true, coordinates: true, x: true, y: true, size: true, areaMin: true, areaMax: true }).extend({
    starId: StarIdSchema,
    ...unknown,
  }),
  PlanetSchema.extend({ starId: StarIdSchema, ...known }),
])

const ShipViewSchema = ShipSchema.extend({
  navigation: z.union([
    ShipSchema.shape.navigation,
    z.strictObject({ type: z.literal(NavigationStateType.IN_TRANSIT), orientationDegrees: z.number() }),
  ]),
})

export type PlayerView = z.infer<typeof PlayerViewSchema>
export const PlayerViewSchema = z.object({
  gameId: GameIdSchema,
  player: PlayerViewPlayerSchema,
  opponents: z.record(PlayerIdSchema, PlayerViewOpponentSchema),
  galaxy: z.object({ systems: z.array(z.object({ star: StarViewSchema, planets: z.array(PlanetViewSchema) })) }),
  ships: z.array(ShipViewSchema),
  buildings: z.array(BuildingSchema),
  turn: TurnNumberSchema,
})
