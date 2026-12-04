import { Assert, type Rng } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Galaxy } from "#shared/domain/world/Galaxy.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"
import { generateGalaxyAttributes } from "#shared/galaxy-creation/attributes/generateGalaxyAttributes.ts"
import type { GalaxyTopology } from "#shared/galaxy-creation/topology/galaxyTopologyGenerator.ts"
import { addMissingHomeSystems, isHomeDistance } from "./homeSystems.ts"

const HOME_ATTRIBUTES = {
  size: PlanetSize.MEDIUM,
  biome: PlanetBiome.OCEANIC,
  area: 5,
  maxPopulation: 15,
  fertility: 3,
  metal: 2,
  fuel: 2,
  energy: 2,
} as const satisfies Partial<Planet>

export function generateHomePlanets({
  galaxyTopology,
  playerIds,
  rng,
}: {
  galaxyTopology: GalaxyTopology
  playerIds: readonly PlayerId[]
  rng: Rng
}): Galaxy {
  if (playerIds.length === 0) {
    return generateGalaxyAttributes({ galaxyTopology, rng })
  }

  const topology = addMissingHomeSystems(galaxyTopology, playerIds.length, rng)
  const galaxy = generateGalaxyAttributes({ galaxyTopology: topology, rng })
  const eligible = galaxy.systems.filter(({ star }) => isHomeDistance(star, topology))
  const homes = rng.draw(eligible, playerIds.length).drawn
  for (const [index, ownerPlayerId] of playerIds.entries()) {
    const system = homes[index]
    Assert.isDefined(system)
    const [planet] = rng.draw([...system.planets], 1).drawn
    Assert.isDefined(planet)
    Object.assign(planet, HOME_ATTRIBUTES, { ownerPlayerId })
  }
  return galaxy
}
