import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { describe, expect, it } from "vitest"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { generateHomePlanets } from "#shared/galaxy-creation/home-planets/generateHomePlanets.ts"
import { systemTopologyGenerator } from "#shared/galaxy-creation/topology/systemTopologyGenerator.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"

describe("generateHomePlanets", () => {
  it("should place homes in distinct cells even when the generator returns no systems", () => {
    // Arrange
    const rng = createSeededRng(42)
    const playerIds = Array.from({ length: 16 }, () => typedParse(PlayerIdSchema, v4()))
    const galaxyTopology = { width: 100, height: 100, systems: [] }

    // Act
    const galaxy = generateHomePlanets({ galaxyTopology, playerIds, rng })

    // Assert
    expect(galaxy.systems).toHaveLength(16)
    expect(new Set(galaxy.systems.map(({ star }) => star.coordinates)).size).toBe(16)
  })

  it.each([2, 4])("should reuse both distance limits and add only missing systems nearby for %i players", (count) => {
    // Arrange
    const rng = createSeededRng(42)
    const playerIds = Array.from({ length: count }, () => typedParse(PlayerIdSchema, v4()))
    const systems = [10, 15, 9, 16].map((distance) => systemTopologyGenerator({ x: 50.5 + distance, y: 50.5 }, rng))
    const galaxyTopology = { width: 101, height: 101, systems }

    // Act
    const galaxy = generateHomePlanets({ galaxyTopology, playerIds, rng })

    // Assert
    expect(galaxy.systems).toHaveLength(count + 2)
    expect(new Set(galaxy.systems.map(({ star }) => star.coordinates)).size).toBe(count + 2)
    expect(galaxy.systems.slice(0, 4).map(({ planets }) => planets.filter((p) => p.ownerPlayerId !== null).length)).toStrictEqual([
      1, 1, 0, 0,
    ])
    for (const { star, planets } of galaxy.systems.slice(4)) {
      expect(Math.min(...systems.map((system) => Math.hypot(star.x - system.star.x, star.y - system.star.y)))).toBeLessThanOrEqual(3)
      expect(planets.filter((p) => p.ownerPlayerId !== null)).toHaveLength(1)
    }
  })
})
