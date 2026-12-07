import type { Rng, XY } from "@guillaume-docquier/tools-ts"
import { IntegerSchema, typedParse } from "@guillaume-docquier/tools-ts/schemas"
import type { Galaxy } from "#shared/domain/world/Galaxy.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetPreset } from "#shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"
import { StarPreset } from "#shared/domain/world/stars/StarPreset.ts"
import { generatePlanetAttributes } from "../attributes/generatePlanetAttributes.ts"
import { STAR_ORBIT_AU, toBodyCoordinates } from "../attributes/toBodyCoordinates.ts"
import { planetTopologyGenerator } from "../topology/planetTopologyGenerator.ts"

const SOL_PLANETS = [
  { name: "Mercury", preset: PlanetPreset.MERCURY, biome: PlanetBiome.METALLIC, size: PlanetSize.SMALL, orbit: 5 },
  { name: "Venus", preset: PlanetPreset.VENUS, biome: PlanetBiome.VOLCANIC, size: PlanetSize.SMALL, orbit: 10 },
  { name: "Earth", preset: PlanetPreset.EARTH, biome: PlanetBiome.OCEANIC, size: PlanetSize.SMALL, orbit: 15 },
  { name: "Mars", preset: PlanetPreset.MARS, biome: PlanetBiome.VOLCANIC, size: PlanetSize.SMALL, orbit: 20 },
  { name: "Jupiter", preset: PlanetPreset.JUPITER, biome: PlanetBiome.GAS, size: PlanetSize.LARGE, orbit: 25 },
  { name: "Saturn", preset: PlanetPreset.SATURN, biome: PlanetBiome.GAS, size: PlanetSize.LARGE, orbit: 30 },
  { name: "Uranus", preset: PlanetPreset.URANUS, biome: PlanetBiome.FROZEN, size: PlanetSize.MEDIUM, orbit: 35 },
  { name: "Neptune", preset: PlanetPreset.NEPTUNE, biome: PlanetBiome.FROZEN, size: PlanetSize.MEDIUM, orbit: 50 },
] as const

export function generateSolSystem(galaxy: Galaxy, sol: XY, rng: Rng): Galaxy {
  const starCoordinates = toBodyCoordinates(sol, STAR_ORBIT_AU)
  const planetCount = galaxy.systems.reduce((sum, system) => sum + system.planets.length, 0)
  const planets = SOL_PLANETS.map((definition, index) =>
    generatePlanetAttributes({
      definition,
      planet: planetTopologyGenerator(sol, typedParse(IntegerSchema, definition.orbit), rng),
      planetNumber: planetCount + index + 1,
      starPosition: sol,
      rng,
    }),
  )
  return {
    systems: galaxy.systems.map((system) =>
      system.star.coordinates === starCoordinates ? { star: { ...system.star, name: "Sol", preset: StarPreset.SOL }, planets } : system,
    ),
  }
}
