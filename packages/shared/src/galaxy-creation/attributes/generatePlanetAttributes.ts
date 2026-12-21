import { Assert, Range, type Rng, type XY } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v5 } from "uuid"
import { NonNegativeInteger } from "#shared/domain/NonNegativeInteger.ts"
import { PositiveInteger } from "#shared/domain/PositiveInteger.ts"
import { NO_METAL, type Planet } from "#shared/domain/world/planets/Planet.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { PlanetNameSchema } from "#shared/domain/world/planets/PlanetName.ts"
import { PlanetPreset } from "#shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"
import { generateName } from "#shared/galaxy-creation/attributes/generateName.ts"
import { toBodyCoordinates } from "#shared/galaxy-creation/attributes/toBodyCoordinates.ts"
import type { PlanetTopology } from "#shared/galaxy-creation/topology/planetTopologyGenerator.ts"

const PLANET_BIOMES = Object.values(PlanetBiome)
const PLANET_SIZES = Object.values(PlanetSize)
const BIOME_INDEX_RANGE = Range.integer({ min: 0, max: PLANET_BIOMES.length - 1 })
const SIZE_INDEX_RANGE = Range.integer({ min: 0, max: PLANET_SIZES.length - 1 })

const DEPOSIT_ROLL = Range.integer({ min: 1, max: 4 })
const METALLIC = {
  chances: 3,
  deposit: Range.integer({ min: 10, max: 20 }),
  production: Range.integer({ min: 2, max: 4 }),
}
const OTHER_ROCKY = {
  chances: 1,
  deposit: Range.integer({ min: 5, max: 15 }),
  production: Range.integer({ min: 1, max: 3 }),
}

const AREA_RANGES = {
  [PlanetSize.SMALL]: Range.integer({ min: 2, max: 6 }),
  [PlanetSize.MEDIUM]: Range.integer({ min: 7, max: 12 }),
  [PlanetSize.LARGE]: Range.integer({ min: 13, max: 19 }),
}

export function planetSizeAttributes(size: PlanetSize, area: PositiveInteger): Pick<Planet, "size" | "area" | "areaMin" | "areaMax"> {
  const { min, max } = AREA_RANGES[size]
  return { size, area, areaMin: PositiveInteger.create(min), areaMax: PositiveInteger.create(max) }
}

function generateMetal(biome: PlanetBiome, preset: PlanetPreset, rng: Rng): Pick<Planet, "metalProduction" | "metalDeposit"> {
  const distribution = biome === PlanetBiome.METALLIC ? METALLIC : OTHER_ROCKY
  if (preset !== PlanetPreset.NONE || biome === PlanetBiome.GAS || rng.int(DEPOSIT_ROLL) > distribution.chances) {
    return NO_METAL
  }
  return {
    metalProduction: NonNegativeInteger.create(rng.int(distribution.production)),
    metalDeposit: NonNegativeInteger.create(rng.int(distribution.deposit)),
  }
}

export function generatePlanetAttributes({
  planet,
  planetNumber,
  definition,
  starPosition,
  rng,
}: {
  planet: PlanetTopology
  definition?: Pick<Planet, "biome" | "size" | "preset"> & { name: string }
  planetNumber: number
  starPosition: XY
  rng: Rng
}): Planet {
  const biome = definition?.biome ?? PLANET_BIOMES[rng.int(BIOME_INDEX_RANGE)]
  const size = definition?.size ?? PLANET_SIZES[rng.int(SIZE_INDEX_RANGE)]
  Assert.isDefined(biome)
  Assert.isDefined(size)

  const preset = definition?.preset ?? PlanetPreset.NONE
  return {
    preset,
    name: typedParse(PlanetNameSchema, definition?.name ?? generateName("planet", rng)),
    biome,
    ...generateMetal(biome, preset, rng),
    ...planetSizeAttributes(size, PositiveInteger.create(rng.int(AREA_RANGES[size]))),
    x: planet.x,
    y: planet.y,
    id: typedParse(PlanetIdSchema, v5(`planet:${planetNumber}`, v5.URL)),
    ownerPlayerId: null,
    coordinates: toBodyCoordinates(starPosition, planet.orbitDistanceAU),
  }
}
