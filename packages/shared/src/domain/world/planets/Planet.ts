import { z } from "zod"
import { PlayerIdSchema, type PlayerId } from "#shared/domain/players/PlayerId.ts"
import { PlanetBiomeSchema, type PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetCoordinatesSchema, type PlanetCoordinates } from "#shared/domain/world/planets/PlanetCoordinates.ts"
import { PlanetIdSchema, type PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { PlanetNameSchema, type PlanetName } from "#shared/domain/world/planets/PlanetName.ts"
import { type PlanetPreset, PlanetPresetSchema } from "#shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSizeSchema, type PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"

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
  readonly metalProduction: number
  readonly metalDeposit: number
  readonly area: number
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
  metalProduction: z.int().nonnegative(),
  metalDeposit: z.int().nonnegative(),
  area: z.number(),
}) satisfies z.ZodType<Planet>
