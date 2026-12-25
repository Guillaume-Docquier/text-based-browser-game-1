import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { StarCoordinatesSchema } from "shared/domain/world/stars/StarCoordinates.ts"
import { StarIdSchema } from "shared/domain/world/stars/StarId.ts"
import { StarPresetSchema } from "shared/domain/world/stars/StarPreset.ts"
import { z } from "zod"

const UnknownStarViewSchema = z.object({
  state: z.literal(ObservationState.UNKNOWN),
  id: StarIdSchema,
  coordinates: StarCoordinatesSchema,
  x: z.number(),
  y: z.number(),
})

const KnownStarViewSchema = z.object({
  state: z.literal([ObservationState.VISIBLE, ObservationState.EXPLORED]),
  observedTurn: TurnNumberSchema,
  id: StarIdSchema,
  coordinates: StarCoordinatesSchema,
  x: z.number(),
  y: z.number(),
  name: z.string(),
  preset: StarPresetSchema,
})

export type StarView = z.infer<typeof StarViewSchema>
export const StarViewSchema = z.discriminatedUnion("state", [UnknownStarViewSchema, KnownStarViewSchema])
