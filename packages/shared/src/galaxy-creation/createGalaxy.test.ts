import { Assert, Distance, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { assert, integer, type Parameters, property, sample, uniqueArray, uuid } from "fast-check"
import { describe, expect, it } from "vitest"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import type { Galaxy } from "#shared/domain/world/Galaxy.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetPreset } from "#shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"
import { StarSchema } from "#shared/domain/world/stars/Star.ts"
import { StarPreset } from "#shared/domain/world/stars/StarPreset.ts"
import { createGalaxy } from "#shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "#shared/galaxy-creation/GalaxyCreationSettings.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"

const galaxySeedCases: Parameters<[number]> = { seed: 762, numRuns: 4, examples: [[0]], endOnFailure: true }
const playerId = uuid({ version: 4 }).map((id) => typedParse(PlayerIdSchema, id))
const homeSystemCounts = [GalaxyCreationSettings.GALAXY_SYSTEMS_COUNT, 10]

const solPlanetCases = [
  { systems: 0, players: 16, seed: 42 },
  { systems: 100, players: 0, seed: 7 },
  { systems: 100, players: 16, seed: 100 },
]
const solCases = [
  { systems: 0, players: 16, seed: 42 },
  { systems: 1000, players: 0, seed: 7 },
  { systems: 1000, players: 16, seed: 100 },
]
describe("createGalaxy", () => {
  it.each(solCases)(
    "GC-SOL-0073 There is 1 special Sol system in the galaxy. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(galaxy.systems.filter(({ star }) => star.preset === StarPreset.SOL)).toHaveLength(1)
    },
  )

  it.each(solCases)(
    "GC-SOL-0074 The Sol system's star is called Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(galaxy.systems.filter(({ star }) => star.preset === StarPreset.SOL).map(({ star }) => star.name)).toStrictEqual(["Sol"])
    },
  )

  it.each(solCases)(
    "GC-SOL-0075 Sol is within 5-7 LY of the galaxy center, inclusive. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const { star } = systemNamedSol(galaxy)
      const distance = Math.hypot(star.x - 50, star.y - 50)
      expect(distance).toBeGreaterThanOrEqual(5)
      expect(distance).toBeLessThanOrEqual(7)
    },
  )

  it.each(solCases)(
    "GC-SOL-0076 The star Sol has the `SOL` star preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(systemNamedSol(galaxy).star.preset).toBe(StarPreset.SOL)
    },
  )

  it.each(solCases)(
    "GC-SOL-0077 The Sol system contains 8 planets: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(
        systemNamedSol(galaxy)
          .planets.map((p) => p.name)
          .sort(),
      ).toStrictEqual(["Earth", "Jupiter", "Mars", "Mercury", "Neptune", "Saturn", "Uranus", "Venus"])
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0078 Mercury is of Small size. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Mercury").size).toBe(PlanetSize.SMALL)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0079 Mercury has a Metallic biome. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Mercury").biome).toBe(PlanetBiome.METALLIC)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0080 Mercury is 5 AU from Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(distanceBetweenPositionsInAU(systemNamedSol(galaxy).star, solPlanet(galaxy, "Mercury"))).toBeCloseTo(5, 6)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0081 Mercury has the `MERCURY` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Mercury").preset).toBe(PlanetPreset.MERCURY)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0082 Venus is of Small size. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Venus").size).toBe(PlanetSize.SMALL)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0083 Venus has a Volcanic biome. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Venus").biome).toBe(PlanetBiome.VOLCANIC)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0084 Venus is 10 AU from Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(distanceBetweenPositionsInAU(systemNamedSol(galaxy).star, solPlanet(galaxy, "Venus"))).toBeCloseTo(10, 6)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0085 Venus has the `VENUS` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Venus").preset).toBe(PlanetPreset.VENUS)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0086 Earth is of Small size. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Earth").size).toBe(PlanetSize.SMALL)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0087 Earth has an Oceanic biome. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Earth").biome).toBe(PlanetBiome.OCEANIC)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0088 Earth is 15 AU from Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(distanceBetweenPositionsInAU(systemNamedSol(galaxy).star, solPlanet(galaxy, "Earth"))).toBeCloseTo(15, 6)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0089 Earth has the `EARTH` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Earth").preset).toBe(PlanetPreset.EARTH)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0090 Mars is of Small size. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Mars").size).toBe(PlanetSize.SMALL)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0091 Mars has a Volcanic biome. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Mars").biome).toBe(PlanetBiome.VOLCANIC)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0092 Mars is 20 AU from Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(distanceBetweenPositionsInAU(systemNamedSol(galaxy).star, solPlanet(galaxy, "Mars"))).toBeCloseTo(20, 6)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0093 Mars has the `MARS` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Mars").preset).toBe(PlanetPreset.MARS)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0094 Jupiter is of Large size. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Jupiter").size).toBe(PlanetSize.LARGE)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0095 Jupiter has a Gas biome. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Jupiter").biome).toBe(PlanetBiome.GAS)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0096 Jupiter is 25 AU from Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(distanceBetweenPositionsInAU(systemNamedSol(galaxy).star, solPlanet(galaxy, "Jupiter"))).toBeCloseTo(25, 6)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0097 Jupiter has the `JUPITER` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Jupiter").preset).toBe(PlanetPreset.JUPITER)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0098 Saturn is of Large size. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Saturn").size).toBe(PlanetSize.LARGE)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0099 Saturn has a Gas biome. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Saturn").biome).toBe(PlanetBiome.GAS)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0100 Saturn is 30 AU from Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(distanceBetweenPositionsInAU(systemNamedSol(galaxy).star, solPlanet(galaxy, "Saturn"))).toBeCloseTo(30, 6)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0101 Saturn has the `SATURN` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Saturn").preset).toBe(PlanetPreset.SATURN)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0102 Uranus is of Medium size. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Uranus").size).toBe(PlanetSize.MEDIUM)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0103 Uranus has an Frozen biome. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Uranus").biome).toBe(PlanetBiome.FROZEN)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0104 Uranus is 35 AU from Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(distanceBetweenPositionsInAU(systemNamedSol(galaxy).star, solPlanet(galaxy, "Uranus"))).toBeCloseTo(35, 6)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0105 Uranus has the `URANUS` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Uranus").preset).toBe(PlanetPreset.URANUS)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0106 Neptune is of Medium size. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Neptune").size).toBe(PlanetSize.MEDIUM)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0107 Neptune has an Frozen biome. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Neptune").biome).toBe(PlanetBiome.FROZEN)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0108 Neptune is 50 AU from Sol. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(distanceBetweenPositionsInAU(systemNamedSol(galaxy).star, solPlanet(galaxy, "Neptune"))).toBeCloseTo(50, 6)
    },
  )

  it.each(solPlanetCases)(
    "GC-SOL-0109 Neptune has the `NEPTUNE` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      expect(solPlanet(galaxy, "Neptune").preset).toBe(PlanetPreset.NEPTUNE)
    },
  )

  it.each(solCases)(
    "GC-STAR-0110 Every star other than Sol has the `NONE` star preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const stars = galaxy.systems.map((s) => s.star).filter((star) => star.name !== "Sol")
      expect(stars.length).toBeGreaterThan(0)
      for (const star of stars) {
        expect(star.preset, `star ${star.coordinates}`).toBe(StarPreset.NONE)
      }
    },
  )

  it.each(solCases)(
    "GC-HOME-0111 Every Home Planet has the `HOME` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const homes = planetsOf(galaxy).filter((p) => p.ownerPlayerId !== null)
      expect(homes).toHaveLength(playerIds.length)
      for (const planet of homes) {
        expect(planet.preset, `planet ${planet.coordinates}`).toBe(PlanetPreset.HOME)
      }
    },
  )

  it.each(solCases)(
    "GC-PLNT-0112 Every planet outside the Sol system other than a Home Planet has the `NONE` planet preset. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const ordinary = galaxy.systems
        .filter((s) => s.star.name !== "Sol")
        .flatMap((s) => s.planets)
        .filter((p) => p.ownerPlayerId === null)
      expect(ordinary.length).toBeGreaterThan(0)
      for (const planet of ordinary) {
        expect(planet.preset, `planet ${planet.coordinates}`).toBe(PlanetPreset.NONE)
      }
    },
  )

  it.each(solCases)(
    "GC-PLNT-0113 A Gas planet's fertility is 0. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const gas = planetsOf(galaxy).filter((p) => p.biome === PlanetBiome.GAS)
      expect(gas.length).toBeGreaterThan(2)
      for (const planet of gas) {
        expect(planet.fertility, `planet ${planet.coordinates}`).toBe(0)
      }
    },
  )

  it.each(solCases)(
    "GC-PLNT-0114 A Gas planet's metal is 0. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const gas = planetsOf(galaxy).filter((p) => p.biome === PlanetBiome.GAS)
      expect(gas.length).toBeGreaterThan(2)
      for (const planet of gas) {
        expect(planet.metal, `planet ${planet.coordinates}`).toBe(0)
      }
    },
  )

  it.each(solCases)(
    "GC-PLNT-0115 A Gas planet's fuel is 0. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const gas = planetsOf(galaxy).filter((p) => p.biome === PlanetBiome.GAS)
      expect(gas.length).toBeGreaterThan(2)
      for (const planet of gas) {
        expect(planet.fuel, `planet ${planet.coordinates}`).toBe(0)
      }
    },
  )

  it.each(solCases)(
    "GC-PLNT-0116 A Gas planet's energy is 0. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const gas = planetsOf(galaxy).filter((p) => p.biome === PlanetBiome.GAS)
      expect(gas.length).toBeGreaterThan(2)
      for (const planet of gas) {
        expect(planet.energy, `planet ${planet.coordinates}`).toBe(0)
      }
    },
  )

  it("GC-0001 When the player list is empty, every planet in the returned galaxy is unowned.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          expect(planet).toStrictEqual(expect.objectContaining({ ownerPlayerId: null }))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-SYS-0002 Each system in the returned galaxy occupies a distinct one-light-year grid cell.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        const cells = galaxy.systems.map(({ star }) => ({ starId: star.id, x: Math.floor(star.x), y: Math.floor(star.y) }))
        const occupants = Map.groupBy(cells, ({ x, y }) => `${x},${y}`)
        expect(
          [...occupants.values()].find((stars) => stars.length > 1),
          "Stars sharing a grid cell",
        ).toBeUndefined()
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0003 With the standard galaxy settings and 1 through 16 distinct players, each supplied player owns exactly one planet.", () => {
    // Arrange
    const fullLobby = uniqueArray(playerId, { minLength: 16, maxLength: 16 })
    assert(
      property(integer(), fullLobby, (seed, lobby) => {
        for (let count = 1; count <= 16; count++) {
          // Arrange
          const playerIds = lobby.slice(0, count)
          const rng = createSeededRng(seed)

          // Act
          const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds, rng })

          // Assert
          const owners = planetsOf(galaxy)
            .map((planet) => planet.ownerPlayerId)
            .filter((owner) => owner !== null)
          expect(owners.toSorted()).toStrictEqual(playerIds.toSorted())
        }
      }),
      { seed: 762, numRuns: 2, endOnFailure: true },
    )
  })

  it("GC-SYS-0004 Each system has x and y coordinates greater than or equal to zero and less than the configured galaxy diameter.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          expect(star).toStrictEqual(inSquare(0, 0, GalaxyCreationSettings.GALAXY_DIAMETER_LIGHT_YEARS))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0005 Every planet other than the supplied players’ Home Planets is unowned.", () => {
    // Arrange
    const lobbies = uniqueArray(playerId, { minLength: 2, maxLength: 16 })
    assert(
      property(integer(), lobbies, (seed, playerIds) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds, rng })

        // Assert
        const owned = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        for (const planet of owned) {
          expect(planet).toStrictEqual(expect.objectContaining({ ownerPlayerId: expect.toBeOneOf(playerIds) }))
        }
        const byOwner = Map.groupBy(owned, (planet) => planet.ownerPlayerId)
        expect(
          [...byOwner.values()].find((planets) => planets.length > 1),
          "Planets sharing an owner",
        ).toBeUndefined()
      }),
      { seed: 762, numRuns: 8, endOnFailure: true },
    )
  })

  it.each([0, 29, 157, 1234, 3173, 13411, 67754, 77861])(
    "GC-0062 With the standard settings, at least 80% of the sectors in the returned galaxy contain at least one system. [seed %i]",
    (seed) => {
      // Arrange
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

      // Assert
      const occupiedSectors = new Set(galaxy.systems.map(({ star }) => star.coordinates.split(":")[0]))
      expect(occupiedSectors.size, "Occupied sectors out of 100").toBeGreaterThanOrEqual(80)
    },
  )

  it("GC-0006 With the standard settings, the galaxy contains 500 through 1,000 systems, inclusive.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        expect(galaxy.systems.length).toBeGreaterThanOrEqual(500)
        expect(galaxy.systems.length).toBeLessThanOrEqual(1_000)
      }),
      galaxySeedCases,
    )
  })

  it("GC-0007 Within a single game, every star and every planet has a distinct ID. This includes star-to-planet comparisons. IDs may repeat across games.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        const bodies = galaxy.systems.flatMap(({ star, planets }, systemIndex) => [
          { id: star.id, coordinates: star.coordinates, location: `systems[${systemIndex}].star` },
          ...planets.map((planet, i) => ({
            id: planet.id,
            coordinates: planet.coordinates,
            location: `systems[${systemIndex}].planets[${i}]`,
          })),
        ])
        expect(
          bodies.find(({ id }) => typeof id !== "string"),
          "Body with a non-string ID",
        ).toBeUndefined()
        const bodiesById = Map.groupBy(bodies, ({ id }) => id)
        expect(
          [...bodiesById.values()].find((matches) => matches.length > 1),
          "Bodies sharing an ID",
        ).toBeUndefined()
      }),
      galaxySeedCases,
    )
  })

  it("GC-SYS-0008 Each system contains exactly one star.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const [index, system] of galaxy.systems.entries()) {
          const result = StarSchema.safeParse(system.star)
          expect(result.error?.issues, `systems[${index}].star: ${JSON.stringify(system.star)}`).toBeUndefined()
        }
      }),
      galaxySeedCases,
    )
  })

  it.each(solCases)(
    "GC-SYS-0009 Each system other than Sol contains between 3 and 7 planets, inclusive. [$systems systems, $players players, seed $seed]",
    ({ systems, players, seed }) => {
      // Arrange
      const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
      const playerIds = sample(playerId, { seed, numRuns: players })
      const rng = createSeededRng(seed)

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

      // Assert
      const ordinary = galaxy.systems.filter(({ star }) => star.name !== "Sol")
      expect(ordinary.length).toBeGreaterThan(0)
      for (const { star, planets } of ordinary) {
        expect(planets.length, `star ${star.coordinates}`).toBeOneOf([3, 4, 5, 6, 7])
      }
    },
  )

  it("GC-SYS-0010 No two planets in the same system occupy the same orbit.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star, planets } of galaxy.systems) {
          const orbits = Map.groupBy(planets, (planet) => Number(planet.coordinates.slice(6)))
          expect(
            [...orbits.values()].find((occupants) => occupants.length > 1),
            `Planets sharing an orbit around star ${star.id}`,
          ).toBeUndefined()
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0011 A star’s coordinates have the form `SECTOR:SYSTEM`.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          expect(star).toStrictEqual(expect.objectContaining({ coordinates: expect.stringMatching(/^\d{2}:\d{2}$/) }))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0012 The `SECTOR` component is a two-digit decimal number from `00` through `99`, with a leading zero for values below 10.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const sector = star.coordinates.split(":")[0]
          expect({ starId: star.id, coordinates: star.coordinates, sector }).toStrictEqual(
            expect.objectContaining({ sector: expect.stringMatching(/^\d{2}$/) }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0013 The `SYSTEM` component is a two-digit decimal number from `00` through `99`, with a leading zero for values below 10.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const system = star.coordinates.split(":")[1]
          expect({ starId: star.id, coordinates: star.coordinates, system }).toStrictEqual(
            expect.objectContaining({ system: expect.stringMatching(/^\d{2}$/) }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0014 The galaxy map is divided into 10 equal rows and 10 equal columns of sectors.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const sectorWidth = GalaxyCreationSettings.GALAXY_DIAMETER_LIGHT_YEARS / 10
          const left = Number(star.coordinates[1]) * sectorWidth
          const bottom = Number(star.coordinates[0]) * sectorWidth
          expect(star).toStrictEqual(inSquare(left, bottom, sectorWidth))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0015 The first `SECTOR` digit is the row containing the star’s `y` position. Rows are numbered from 0 in order of increasing `y`.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const sectorRow = star.coordinates[0]
          expect({ starId: star.id, coordinates: star.coordinates, y: star.y, sectorRow }).toStrictEqual(
            expect.objectContaining({
              sectorRow: String(Math.floor(star.y / 10)),
            }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0016 The second `SECTOR` digit is the column containing the star’s `x` position. Columns are numbered from 0 in order of increasing `x`.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const sectorColumn = star.coordinates[1]
          expect({ starId: star.id, coordinates: star.coordinates, x: star.x, sectorColumn }).toStrictEqual(
            expect.objectContaining({
              sectorColumn: String(Math.floor(star.x / 10)),
            }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0017 Each sector is divided into 10 rows and 10 columns of one-light-year cells.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const left = Number(star.coordinates[1]) * 10 + Number(star.coordinates[4])
          const bottom = Number(star.coordinates[0]) * 10 + Number(star.coordinates[3])
          expect(star).toStrictEqual(inSquare(left, bottom, 1))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0018 The first `SYSTEM` digit is the row containing the star’s `y` position within its sector. Rows are numbered from 0 in order of increasing `y` within each sector.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const cellRow = star.coordinates[3]
          expect({ starId: star.id, coordinates: star.coordinates, y: star.y, cellRow }).toStrictEqual(
            expect.objectContaining({
              cellRow: String(Math.floor(star.y % 10)),
            }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0019 The second `SYSTEM` digit is the column containing the star’s `x` position within its sector. Columns are numbered from 0 in order of increasing `x` within each sector.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const cellColumn = star.coordinates[4]
          expect({ starId: star.id, coordinates: star.coordinates, x: star.x, cellColumn }).toStrictEqual(
            expect.objectContaining({
              cellColumn: String(Math.floor(star.x % 10)),
            }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it.each([
    { seed: 570, angle: Math.PI, axis: "x", boundary: 60, side: "lower", touchesBoundary: Object.is },
    { seed: 89, angle: 1.5 * Math.PI, axis: "y", boundary: 40, side: "lower", touchesBoundary: Object.is },
    { seed: 76, angle: 0, axis: "x", boundary: 40, side: "upper", touchesBoundary: justBelowBoundary },
    { seed: 163, angle: Math.PI / 2, axis: "y", boundary: 50, side: "upper", touchesBoundary: justBelowBoundary },
  ] as const)(
    "GC-CORD-0020 Each sector and cell includes its lower `x` and `y` boundaries and excludes its upper `x` and `y` boundaries. [$side $axis boundary $boundary, seed $seed]",
    ({ seed, angle, axis, boundary, touchesBoundary }) => {
      // Arrange
      const rng = { ...createSeededRng(seed), float: (): number => angle }

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

      // Assert
      const allPlanets = planetsOf(galaxy)
      const closest = allPlanets.toSorted((a, b) => Math.abs(a[axis] - boundary) - Math.abs(b[axis] - boundary))[0]
      expect(
        allPlanets.find((planet) => touchesBoundary(planet[axis], boundary)),
        `Closest planet to the boundary: ${closest?.id} at ${axis}=${closest?.[axis]}`,
      ).toBeDefined()
      for (const { star, planets } of galaxy.systems) {
        for (const body of [star, ...planets]) {
          const sectorLeft = Number(body.coordinates[1]) * 10
          const sectorBottom = Number(body.coordinates[0]) * 10
          expect(body).toStrictEqual(inSquare(sectorLeft, sectorBottom, 10))
          expect(body).toStrictEqual(inSquare(sectorLeft + Number(body.coordinates[4]), sectorBottom + Number(body.coordinates[3]), 1))
        }
      }
    },
  )

  it("GC-CORD-0021 A planet’s coordinates have the form `SECTOR:SYSTEM:ORBIT`.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          expect(planet).toStrictEqual(expect.objectContaining({ coordinates: expect.stringMatching(/^\d{2}:\d{2}:\d{2}$/) }))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0022 Each planet’s `SECTOR` component equals its star’s `SECTOR` component.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star, planets } of galaxy.systems) {
          for (const planet of planets) {
            const sector = planet.coordinates.split(":")[0]
            expect({ planet, star, sector }).toStrictEqual(expect.objectContaining({ sector: star.coordinates.split(":")[0] }))
          }
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0023 Each planet’s `SYSTEM` component equals its star’s `SYSTEM` component.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star, planets } of galaxy.systems) {
          for (const planet of planets) {
            const system = planet.coordinates.split(":")[1]
            expect({ planet, star, system }).toStrictEqual(expect.objectContaining({ system: star.coordinates.split(":")[1] }))
          }
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0024 Each planet’s position `(x, y)` lies within the sector identified by its `SECTOR` component.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          const sectorWidth = GalaxyCreationSettings.GALAXY_DIAMETER_LIGHT_YEARS / 10
          const left = Number(planet.coordinates[1]) * sectorWidth
          const bottom = Number(planet.coordinates[0]) * sectorWidth
          expect(planet).toStrictEqual(inSquare(left, bottom, sectorWidth))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0025 Each planet’s position `(x, y)` lies within the one-light-year cell identified by its `SECTOR` and `SYSTEM` components.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          const left = Number(planet.coordinates[1]) * 10 + Number(planet.coordinates[4])
          const bottom = Number(planet.coordinates[0]) * 10 + Number(planet.coordinates[3])
          expect(planet).toStrictEqual(inSquare(left, bottom, 1))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0026 Each planet’s `x` and `y` positions are greater than or equal to zero and less than the configured galaxy diameter.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          expect(planet).toStrictEqual(inSquare(0, 0, GalaxyCreationSettings.GALAXY_DIAMETER_LIGHT_YEARS))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0027 The `ORBIT` component is a two-digit decimal number from `00` through `50`, inclusive, with a leading zero for values below 10.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          const orbit = planet.coordinates.split(":")[2]
          expect({ planetId: planet.id, coordinates: planet.coordinates, orbit }).toStrictEqual(
            expect.objectContaining({
              orbit: expect.stringMatching(/^(?:[0-4]\d|50)$/),
            }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-CORD-0028 The numeric value of `ORBIT` equals the distance between the planet’s position and its star’s position, measured in astronomical units and rounded to the nearest whole AU.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star, planets } of galaxy.systems) {
          for (const planet of planets) {
            const distance = Distance.create(Math.hypot(planet.x - star.x, planet.y - star.y), UnitOfDistance.LIGHT_YEARS)
            const expectedAU = Math.round(Distance.in(distance, UnitOfDistance.ASTRONOMICAL_UNITS))
            const orbitAU = Number(planet.coordinates.slice(6))
            expect({ star, planet, orbitAU }).toStrictEqual(expect.objectContaining({ orbitAU: expectedAU }))
          }
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0029 A generated planet name contains 1 through 36 characters, inclusive.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          const characterCount = Array.from(planet.name).length
          expect({ id: planet.id, name: planet.name, characterCount }).toStrictEqual(
            expect.objectContaining({ name: expect.stringMatching(/^.{1,36}$/su) }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0030 A generated planet name has no leading or trailing whitespace.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          expect(planet).toStrictEqual(expect.objectContaining({ name: planet.name.trim() }))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0031 A generated planet name contains no null character.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          expect({ id: planet.id, name: JSON.stringify(planet.name), nullIndex: planet.name.indexOf("\0") }).toStrictEqual(
            expect.objectContaining({ nullIndex: -1 }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-STAR-0032 A generated star name contains 1 through 36 characters, inclusive.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          const characterCount = Array.from(star.name).length
          expect({ id: star.id, name: star.name, characterCount }).toStrictEqual(
            expect.objectContaining({ name: expect.stringMatching(/^.{1,36}$/su) }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-STAR-0033 A generated star name has no leading or trailing whitespace.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          expect(star).toStrictEqual(expect.objectContaining({ name: star.name.trim() }))
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-STAR-0034 A generated star name contains no null character.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const { star } of galaxy.systems) {
          expect({ id: star.id, name: JSON.stringify(star.name), nullIndex: star.name.indexOf("\0") }).toStrictEqual(
            expect.objectContaining({ nullIndex: -1 }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0035 Each planet has one of the following biomes: Gas, Oceanic, Metallic, Frozen, and Volcanic.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          expect(planet).toStrictEqual(
            expect.objectContaining({
              biome: expect.toBeOneOf([
                PlanetBiome.GAS,
                PlanetBiome.OCEANIC,
                PlanetBiome.METALLIC,
                PlanetBiome.FROZEN,
                PlanetBiome.VOLCANIC,
              ]),
            }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0036 An Oceanic planet’s fertility is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [2, 3, 4]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.OCEANIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ fertility: expect.toBeOneOf(allowed) }))
          observed.add(planet.fertility)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0037 An Oceanic planet’s metal is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.OCEANIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ metal: expect.toBeOneOf(allowed) }))
          observed.add(planet.metal)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0038 An Oceanic planet’s fuel is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2, 3]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.OCEANIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ fuel: expect.toBeOneOf(allowed) }))
          observed.add(planet.fuel)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0039 An Oceanic planet’s energy is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.OCEANIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ energy: expect.toBeOneOf(allowed) }))
          observed.add(planet.energy)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0040 A Metallic planet’s fertility is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.METALLIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ fertility: expect.toBeOneOf(allowed) }))
          observed.add(planet.fertility)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0041 A Metallic planet’s metal is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [2, 3, 4]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.METALLIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ metal: expect.toBeOneOf(allowed) }))
          observed.add(planet.metal)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0042 A Metallic planet’s fuel is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.METALLIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ fuel: expect.toBeOneOf(allowed) }))
          observed.add(planet.fuel)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0043 A Metallic planet’s energy is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2, 3]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.METALLIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ energy: expect.toBeOneOf(allowed) }))
          observed.add(planet.energy)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0044 A Frozen planet’s fertility is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.FROZEN)) {
          expect(planet).toStrictEqual(expect.objectContaining({ fertility: expect.toBeOneOf(allowed) }))
          observed.add(planet.fertility)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0045 A Frozen planet’s metal is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2, 3]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.FROZEN)) {
          expect(planet).toStrictEqual(expect.objectContaining({ metal: expect.toBeOneOf(allowed) }))
          observed.add(planet.metal)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0046 A Frozen planet’s fuel is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [2, 3, 4]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.FROZEN)) {
          expect(planet).toStrictEqual(expect.objectContaining({ fuel: expect.toBeOneOf(allowed) }))
          observed.add(planet.fuel)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0047 A Frozen planet’s energy is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.FROZEN)) {
          expect(planet).toStrictEqual(expect.objectContaining({ energy: expect.toBeOneOf(allowed) }))
          observed.add(planet.energy)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0048 A Volcanic planet’s fertility is an integer from 2 through 3, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [2, 3]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.VOLCANIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ fertility: expect.toBeOneOf(allowed) }))
          observed.add(planet.fertility)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0049 A Volcanic planet’s metal is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.VOLCANIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ metal: expect.toBeOneOf(allowed) }))
          observed.add(planet.metal)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0050 A Volcanic planet’s fuel is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [1, 2]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.VOLCANIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ fuel: expect.toBeOneOf(allowed) }))
          observed.add(planet.fuel)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0051 A Volcanic planet’s energy is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [2, 3, 4]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ biome }) => biome === PlanetBiome.VOLCANIC)) {
          expect(planet).toStrictEqual(expect.objectContaining({ energy: expect.toBeOneOf(allowed) }))
          observed.add(planet.energy)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0052 Each planet has one of three sizes. The possible sizes are Small, Medium, and Large.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy)) {
          expect(planet).toStrictEqual(
            expect.objectContaining({ size: expect.toBeOneOf([PlanetSize.SMALL, PlanetSize.MEDIUM, PlanetSize.LARGE]) }),
          )
        }
      }),
      galaxySeedCases,
    )
  })

  it("GC-PLNT-0053 A Small planet’s area is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [2, 3, 4]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ size }) => size === PlanetSize.SMALL)) {
          expect(planet).toStrictEqual(expect.objectContaining({ area: expect.toBeOneOf(allowed) }))
          observed.add(planet.area)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0054 A Small planet’s maximum population is an integer from 5 through 10, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [5, 6, 7, 8, 9, 10]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ size }) => size === PlanetSize.SMALL)) {
          expect(planet).toStrictEqual(expect.objectContaining({ maxPopulation: expect.toBeOneOf(allowed) }))
          observed.add(planet.maxPopulation)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0055 A Medium planet’s area is an integer from 4 through 7, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [4, 5, 6, 7]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ size }) => size === PlanetSize.MEDIUM)) {
          expect(planet).toStrictEqual(expect.objectContaining({ area: expect.toBeOneOf(allowed) }))
          observed.add(planet.area)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0056 A Medium planet’s maximum population is an integer from 10 through 20, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ size }) => size === PlanetSize.MEDIUM)) {
          expect(planet).toStrictEqual(expect.objectContaining({ maxPopulation: expect.toBeOneOf(allowed) }))
          observed.add(planet.maxPopulation)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0057 A Large planet’s area is an integer from 7 through 11, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [7, 8, 9, 10, 11]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ size }) => size === PlanetSize.LARGE)) {
          expect(planet).toStrictEqual(expect.objectContaining({ area: expect.toBeOneOf(allowed) }))
          observed.add(planet.area)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it("GC-PLNT-0058 A Large planet’s maximum population is an integer from 20 through 35, inclusive. The generator can produce every integer in this range.", () => {
    // Arrange
    const allowed = [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35]
    const observed = new Set<number>()
    assert(
      property(integer(), (seed) => {
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

        // Assert
        for (const planet of planetsOf(galaxy).filter(({ size }) => size === PlanetSize.LARGE)) {
          expect(planet).toStrictEqual(expect.objectContaining({ maxPopulation: expect.toBeOneOf(allowed) }))
          observed.add(planet.maxPopulation)
        }
      }),
      galaxySeedCases,
    )
    expect(observed).toStrictEqual(new Set(allowed))
  })

  it.each([
    { systems: GalaxyCreationSettings.GALAXY_SYSTEMS_COUNT, minPlayers: 2 },
    { systems: 10, minPlayers: 16 },
  ])(
    "GC-0059 The same galaxy settings, player IDs, and initial random-generator state produce the same complete galaxy. [$systems requested systems, $minPlayers–16 players]",
    ({ systems, minPlayers }) => {
      assert(
        property(integer(), uniqueArray(playerId, { minLength: minPlayers, maxLength: 16 }), (seed, playerIds) => {
          // Arrange
          const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
          const original = createGalaxy({ galaxyCreationSettings, playerIds, rng: createSeededRng(seed) })
          // Act
          const repeated = createGalaxy({ galaxyCreationSettings, playerIds: [...playerIds], rng: createSeededRng(seed) })
          // Assert
          const { systems: actualSystems, ...actualGalaxy } = repeated
          const { systems: expectedSystems, ...expectedGalaxy } = original
          expect(actualGalaxy).toStrictEqual(expectedGalaxy)
          expect(actualSystems).toHaveLength(expectedSystems.length)
          for (const [index, system] of expectedSystems.entries()) {
            expect(actualSystems[index], `systems[${index}] at ${system.star.coordinates}`).toStrictEqual(system)
          }
        }),
        { seed: 762, numRuns: 8, endOnFailure: true },
      )
    },
  )

  it.each(homeSystemCounts)("GC-HOME-0063 No two Home Planets share a star system. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ star, planets }) =>
          planets.filter((planet) => planet.ownerPlayerId !== null).map((planet) => ({ star, planet })),
        )
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map(({ planet }) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        const coordinates = homes.map(({ star }) => star.coordinates)
        expect(coordinates).toStrictEqual([...new Set(coordinates)])
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })

  it.each(homeSystemCounts)(
    "GC-HOME-0064 The straight-line distance from each Home Planet System to Sol is 10–15 light-years, inclusive. [%i requested systems]",
    (systems) => {
      assert(
        property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
          // Arrange
          const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
          const rng = createSeededRng(seed)

          // Act
          const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

          // Assert
          const homes = galaxy.systems.flatMap(({ star, planets }) =>
            planets.filter((planet) => planet.ownerPlayerId !== null).map((planet) => ({ star, planet })),
          )
          expect(homes).toHaveLength(playerIds.length)
          expect(new Set(homes.map(({ planet }) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
          const sol = systemNamedSol(galaxy).star
          for (const { star } of homes) {
            const distance = Math.hypot(star.x - sol.x, star.y - sol.y)
            expect(distance, `Star ${star.coordinates}`).toBeGreaterThanOrEqual(10)
            expect(distance, `Star ${star.coordinates}`).toBeLessThanOrEqual(15)
          }
        }),
        { seed: 762, numRuns: 4, endOnFailure: true },
      )
    },
  )

  it.each(homeSystemCounts)("GC-HOME-0065 Every Home Planet is of Medium size. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map((planet) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        for (const planet of homes) {
          expect(planet.size, `Planet ${planet.coordinates}`).toBe(PlanetSize.MEDIUM)
        }
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })

  it.each(homeSystemCounts)("GC-HOME-0066 Every Home Planet has an Oceanic biome. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map((planet) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        for (const planet of homes) {
          expect(planet.biome, `Planet ${planet.coordinates}`).toBe(PlanetBiome.OCEANIC)
        }
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })

  it.each(homeSystemCounts)("GC-HOME-0067 Every Home Planet has 5 area. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map((planet) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        for (const planet of homes) {
          expect(planet.area, `Planet ${planet.coordinates}`).toBe(5)
        }
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })

  it.each(homeSystemCounts)("GC-HOME-0068 Every Home Planet has 15 maximum population. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map((planet) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        for (const planet of homes) {
          expect(planet.maxPopulation, `Planet ${planet.coordinates}`).toBe(15)
        }
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })

  it.each(homeSystemCounts)("GC-HOME-0069 Every Home Planet has 3 fertility. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map((planet) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        for (const planet of homes) {
          expect(planet.fertility, `Planet ${planet.coordinates}`).toBe(3)
        }
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })

  it.each(homeSystemCounts)("GC-HOME-0070 Every Home Planet has 2 metal. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map((planet) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        for (const planet of homes) {
          expect(planet.metal, `Planet ${planet.coordinates}`).toBe(2)
        }
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })

  it.each(homeSystemCounts)("GC-HOME-0071 Every Home Planet has 2 fuel. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map((planet) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        for (const planet of homes) {
          expect(planet.fuel, `Planet ${planet.coordinates}`).toBe(2)
        }
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })

  it.each(homeSystemCounts)("GC-HOME-0072 Every Home Planet has 2 energy. [%i requested systems]", (systems) => {
    assert(
      property(integer(), uniqueArray(playerId, { minLength: 16, maxLength: 16 }), (seed, playerIds) => {
        // Arrange
        const galaxyCreationSettings = { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: systems }
        const rng = createSeededRng(seed)

        // Act
        const galaxy = createGalaxy({ galaxyCreationSettings, playerIds, rng })

        // Assert
        const homes = galaxy.systems.flatMap(({ planets }) => planets).filter((planet) => planet.ownerPlayerId !== null)
        expect(homes).toHaveLength(playerIds.length)
        expect(new Set(homes.map((planet) => planet.ownerPlayerId))).toStrictEqual(new Set(playerIds))
        for (const planet of homes) {
          expect(planet.energy, `Planet ${planet.coordinates}`).toBe(2)
        }
      }),
      { seed: 762, numRuns: 4, endOnFailure: true },
    )
  })
})

function justBelowBoundary(position: number, boundary: number): boolean {
  return position < boundary && boundary - position < 1e-12
}

function planetsOf(galaxy: Galaxy): Planet[] {
  return galaxy.systems.flatMap((system) => system.planets)
}

function inSquare(left: number, bottom: number, width: number): ReturnType<typeof expect.objectContaining> {
  const inInterval = (min: number): ReturnType<typeof expect.toSatisfy> =>
    expect.toSatisfy((position: number) => position >= min && position < min + width, `[${min}, ${min + width})`)
  return expect.objectContaining({ x: inInterval(left), y: inInterval(bottom) })
}

function systemNamedSol(galaxy: Galaxy): Galaxy["systems"][number] {
  const systems = galaxy.systems.filter(({ star }) => star.name === "Sol")
  expect(systems).toHaveLength(1)
  Assert.isDefined(systems[0])
  return systems[0]
}

function solPlanet(galaxy: Galaxy, name: string): Planet {
  const planets = systemNamedSol(galaxy).planets.filter((planet) => planet.name === name)
  expect(planets, `Planet ${name}`).toHaveLength(1)
  Assert.isDefined(planets[0])
  return planets[0]
}

function distanceBetweenPositionsInAU(star: Galaxy["systems"][number]["star"], planet: Planet): number {
  const distance = Distance.create(Math.hypot(planet.x - star.x, planet.y - star.y), UnitOfDistance.LIGHT_YEARS)
  return Distance.in(distance, UnitOfDistance.ASTRONOMICAL_UNITS)
}
