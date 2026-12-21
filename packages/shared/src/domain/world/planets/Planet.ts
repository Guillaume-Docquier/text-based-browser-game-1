import {
  type Integer,
  IntegerSchema,
  type NonNegativeNumber,
  NonNegativeNumberSchema,
  typedParse,
} from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"
import { PlayerIdSchema, type PlayerId } from "#shared/domain/players/PlayerId.ts"
import { PlanetBiomeSchema, type PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetCoordinatesSchema, type PlanetCoordinates } from "#shared/domain/world/planets/PlanetCoordinates.ts"
import { PlanetIdSchema, type PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { PlanetNameSchema, type PlanetName } from "#shared/domain/world/planets/PlanetName.ts"
import { type PlanetPreset, PlanetPresetSchema } from "#shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSizeSchema, type PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"

type NonNegativeInteger = Integer & NonNegativeNumber
export const NonNegativeIntegerSchema = IntegerSchema.and(NonNegativeNumberSchema) satisfies z.ZodType<NonNegativeInteger>
const zero = typedParse(NonNegativeIntegerSchema, 0)
export const NO_METAL = { metalProduction: zero, metalDeposit: zero } as const

export type Planet = {
  readonly preset: PlanetPreset
  readonly id: PlanetId
  readonly ownerPlayerId: PlayerId | null
  readonly name: PlanetName
  readonly coordinates: PlanetCoordinates
  readonly x: number
  readonly y: number
  readonly biome: PlanetBiome
  readonly size: PlanetSize
  readonly metalProduction: NonNegativeInteger
  readonly metalDeposit: NonNegativeInteger
  readonly area: number
  readonly areaMin: number
  readonly areaMax: number
}

export const PlanetSchema = z.object({
  preset: PlanetPresetSchema,
  id: PlanetIdSchema,
  ownerPlayerId: PlayerIdSchema.nullable(),
  name: PlanetNameSchema,
  coordinates: PlanetCoordinatesSchema,
  x: z.number(),
  y: z.number(),
  biome: PlanetBiomeSchema,
  size: PlanetSizeSchema,
  metalProduction: NonNegativeIntegerSchema,
  metalDeposit: NonNegativeIntegerSchema,
  area: z.number(),
  areaMin: z.number(),
  areaMax: z.number(),
}) satisfies z.ZodType<Planet>
