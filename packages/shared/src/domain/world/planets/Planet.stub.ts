import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { PlanetSchema, type Planet } from "#shared/domain/world/planets/Planet.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetPreset } from "#shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"

export function createPlanetStub({
  id = v4(),
  ownerPlayerId = null,
  name = `planet-${id.slice(0, 8)}`,
  areaMin = 1,
  area = areaMin,
  ...overrides
}: Partial<UnbrandedProperties<Planet>> = {}): Planet {
  return typedParse(PlanetSchema, {
    preset: PlanetPreset.NONE,
    id,
    ownerPlayerId,
    name,
    coordinates: "00:00:01",
    x: 0,
    y: 0,
    biome: PlanetBiome.OCEANIC,
    size: PlanetSize.SMALL,
    metalProduction: 1,
    metalDeposit: 10,
    area,
    areaMin,
    areaMax: 19,
    ...overrides,
  })
}
