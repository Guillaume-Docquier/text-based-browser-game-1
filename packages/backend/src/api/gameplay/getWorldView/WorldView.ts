import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "shared/domain/games/TurnNumber.ts"
import { NonNegativeIntegerSchema } from "shared/domain/NonNegativeInteger.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { CreditsSchema } from "shared/domain/players/Credits.ts"
import { PlayerColorSchema } from "shared/domain/players/PlayerColor.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { PositiveIntegerSchema } from "shared/domain/PositiveInteger.ts"
import { BodyRefSchema } from "shared/domain/world/BodyRef.ts"
import { BuildingDetailsSchema } from "shared/domain/world/buildings/BuildingDetails.ts"
import { BuildingIdSchema } from "shared/domain/world/buildings/BuildingId.ts"
import { AreaNumberSchema } from "shared/domain/world/planets/AreaNumber.ts"
import { PlanetBiomeSchema } from "shared/domain/world/planets/PlanetBiome.ts"
import { PlanetCoordinatesSchema } from "shared/domain/world/planets/PlanetCoordinates.ts"
import { PlanetIdSchema } from "shared/domain/world/planets/PlanetId.ts"
import { PlanetNameSchema } from "shared/domain/world/planets/PlanetName.ts"
import { PlanetPresetSchema } from "shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSizeSchema } from "shared/domain/world/planets/PlanetSize.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipIdSchema } from "shared/domain/world/ships/ShipId.ts"
import { ShipTypeSchema } from "shared/domain/world/ships/ShipType.ts"
import { StarCoordinatesSchema } from "shared/domain/world/stars/StarCoordinates.ts"
import { StarIdSchema } from "shared/domain/world/stars/StarId.ts"
import { StarPresetSchema } from "shared/domain/world/stars/StarPreset.ts"
import { z } from "zod"

const PlayerViewSchema = z.object({
  id: PlayerIdSchema,
  color: PlayerColorSchema,
  credits: CreditsSchema,
})

const OpponentViewSchema = z.object({
  id: PlayerIdSchema,
  color: PlayerColorSchema,
})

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
const StarViewSchema = z.discriminatedUnion("state", [UnknownStarViewSchema, KnownStarViewSchema])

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
const PlanetViewSchema = z.discriminatedUnion("state", [UnknownPlanetViewSchema, KnownPlanetViewSchema])

const StarSystemViewSchema = z.object({
  star: StarViewSchema,
  planets: z.array(PlanetViewSchema),
})

const GalaxyViewSchema = z.object({
  systems: z.array(StarSystemViewSchema),
})

const StationedNavigationViewSchema = z.strictObject({
  type: z.literal(NavigationStateType.STATIONED),
  at: BodyRefSchema,
})

const InTransitNavigationViewSchema = z.strictObject({
  type: z.literal(NavigationStateType.IN_TRANSIT),
  turnsTraveled: z.int().nonnegative(),
  turnsRequired: z.int().positive(),
  origin: BodyRefSchema,
  destination: BodyRefSchema,
})

const OpponentInTransitNavigationViewSchema = z.strictObject({
  type: z.literal(NavigationStateType.IN_TRANSIT),
  orientationDegrees: z.number(),
})

const ShipNavigationViewSchema = z.union([
  StationedNavigationViewSchema,
  InTransitNavigationViewSchema,
  OpponentInTransitNavigationViewSchema,
])

const ShipViewSchema = z.object({
  id: ShipIdSchema,
  ownerPlayerId: PlayerIdSchema,
  type: ShipTypeSchema,
  x: z.number(),
  y: z.number(),
  navigation: ShipNavigationViewSchema,
})

const BuildingViewSchema = z.intersection(
  z.object({
    id: BuildingIdSchema,
    planetId: PlanetIdSchema,
    area: AreaNumberSchema,
  }),
  BuildingDetailsSchema,
)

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
