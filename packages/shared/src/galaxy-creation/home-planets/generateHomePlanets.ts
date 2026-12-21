import { Assert, type Rng, type XY } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { PositiveInteger } from "#shared/domain/PositiveInteger.ts"
import type { Galaxy } from "#shared/domain/world/Galaxy.ts"
import { NO_METAL, type Planet } from "#shared/domain/world/planets/Planet.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetPreset } from "#shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"
import { planetSizeAttributes } from "../attributes/generatePlanetAttributes.ts"
import { isHomeDistance } from "./homeDistance.ts"

const HOME_ATTRIBUTES = {
  preset: PlanetPreset.HOME,
  biome: PlanetBiome.OCEANIC,
  ...planetSizeAttributes(PlanetSize.MEDIUM, PositiveInteger.create(9)),
} as const satisfies Partial<Planet>

export function generateHomePlanets({
  galaxy,
  center,
  playerIds,
  rng,
}: {
  galaxy: Galaxy
  center: XY
  playerIds: readonly PlayerId[]
  rng: Rng
}): Galaxy {
  if (playerIds.length === 0) {
    return galaxy
  }

  const eligible = galaxy.systems.filter(({ star }) => isHomeDistance(star, center))
  const homes = rng.draw(eligible, playerIds.length).drawn
  for (const [index, ownerPlayerId] of playerIds.entries()) {
    const system = homes[index]
    Assert.isDefined(system)
    for (const neighbor of system.planets) {
      Object.assign(neighbor, NO_METAL)
    }
    const [planet] = rng.draw([...system.planets], 1).drawn
    Assert.isDefined(planet)
    Object.assign(planet, HOME_ATTRIBUTES, { ownerPlayerId })
  }
  return galaxy
}
