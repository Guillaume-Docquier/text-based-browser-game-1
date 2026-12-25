import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { NonNegativeIntegerSchema } from "shared/domain/NonNegativeInteger.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { PositiveIntegerSchema } from "shared/domain/PositiveInteger.ts"
import { PlanetBiomeSchema } from "shared/domain/world/planets/PlanetBiome.ts"
import { PlanetCoordinatesSchema } from "shared/domain/world/planets/PlanetCoordinates.ts"
import { PlanetIdSchema } from "shared/domain/world/planets/PlanetId.ts"
import { PlanetNameSchema } from "shared/domain/world/planets/PlanetName.ts"
import { PlanetPresetSchema } from "shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSizeSchema } from "shared/domain/world/planets/PlanetSize.ts"
import { z } from "zod"

const UnknownPlanetViewSchema = z.object({
  state: z.literal(ObservationState.UNKNOWN),
  id: PlanetIdSchema,
  coordinates: PlanetCoordinatesSchema,
  x: z.number(),
  y: z.number(),
  size: PlanetSizeSchema,
  areaMin: PositiveIntegerSchema,
  areaMax: PositiveIntegerSchema,
})

const KnownPlanetViewSchema = z.object({
  state: z.literal([ObservationState.VISIBLE, ObservationState.EXPLORED]),
  observedTurn: TurnNumberSchema,
  id: PlanetIdSchema,
  coordinates: PlanetCoordinatesSchema,
  x: z.number(),
  y: z.number(),
  size: PlanetSizeSchema,
  areaMin: PositiveIntegerSchema,
  areaMax: PositiveIntegerSchema,
  name: PlanetNameSchema,
  preset: PlanetPresetSchema,
  ownerPlayerId: PlayerIdSchema.nullable(),
  biome: PlanetBiomeSchema,
  area: PositiveIntegerSchema,
  metalProduction: NonNegativeIntegerSchema,
  metalDeposit: NonNegativeIntegerSchema,
})

export type PlanetView = z.infer<typeof PlanetViewSchema>
export const PlanetViewSchema = z.discriminatedUnion("state", [UnknownPlanetViewSchema, KnownPlanetViewSchema])
