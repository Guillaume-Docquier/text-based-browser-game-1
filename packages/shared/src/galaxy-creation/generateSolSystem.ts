import type { Rng, XY } from "@guillaume-docquier/tools-ts"
import { BodyPreset } from "#shared/domain/world/BodyPreset.ts"
import type { Galaxy } from "#shared/domain/world/Galaxy.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"
import { generatePlanetAttributes } from "./attributes/generatePlanetAttributes.ts"
import { toStarCoordinates } from "./attributes/toStarCoordinates.ts"
import { planetTopologyGenerator } from "./topology/planetTopologyGenerator.ts"

const SOL_PLANETS = [
  { name: "Mercury", preset: BodyPreset.MERCURY, biome: PlanetBiome.METALLIC, size: PlanetSize.SMALL, orbit: 5 },
  { name: "Venus", preset: BodyPreset.VENUS, biome: PlanetBiome.VOLCANIC, size: PlanetSize.SMALL, orbit: 10 },
  { name: "Earth", preset: BodyPreset.EARTH, biome: PlanetBiome.OCEANIC, size: PlanetSize.SMALL, orbit: 15 },
  { name: "Mars", preset: BodyPreset.MARS, biome: PlanetBiome.VOLCANIC, size: PlanetSize.SMALL, orbit: 20 },
  { name: "Jupiter", preset: BodyPreset.JUPITER, biome: PlanetBiome.GAS, size: PlanetSize.LARGE, orbit: 25 },
  { name: "Saturn", preset: BodyPreset.SATURN, biome: PlanetBiome.GAS, size: PlanetSize.LARGE, orbit: 30 },
  { name: "Uranus", preset: BodyPreset.URANUS, biome: PlanetBiome.FROZEN, size: PlanetSize.MEDIUM, orbit: 35 },
  { name: "Neptune", preset: BodyPreset.NEPTUNE, biome: PlanetBiome.FROZEN, size: PlanetSize.MEDIUM, orbit: 50 },
] as const

export function generateSolSystem(galaxy: Galaxy, sol: XY, rng: Rng): Galaxy {
  const starCoordinates = toStarCoordinates(sol)
  const planetCount = galaxy.systems.reduce((sum, system) => sum + system.planets.length, 0)
  const planets = SOL_PLANETS.map((definition, index) =>
    generatePlanetAttributes({
      definition,
      planet: planetTopologyGenerator(sol, definition.orbit, rng),
      planetNumber: planetCount + index + 1,
      starCoordinates,
      rng,
    }),
  )
  return {
    systems: galaxy.systems.map((system) =>
      system.star.coordinates === starCoordinates ? { star: { ...system.star, name: "Sol", preset: BodyPreset.SOL }, planets } : system,
    ),
  }
}
