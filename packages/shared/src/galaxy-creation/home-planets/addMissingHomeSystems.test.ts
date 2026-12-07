import { describe, expect, it } from "vitest"
import { STAR_ORBIT_AU, toBodyCoordinates } from "#shared/galaxy-creation/attributes/toBodyCoordinates.ts"
import { systemTopologyGenerator } from "#shared/galaxy-creation/topology/systemTopologyGenerator.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { addMissingHomeSystems } from "./addMissingHomeSystems.ts"

describe("addMissingHomeSystems", () => {
  it("should place systems in distinct cells even when the initial topology is empty", () => {
    // Arrange
    const rng = createSeededRng(42)
    const topology = { width: 100, height: 100, systems: [] }

    // Act
    const result = addMissingHomeSystems(topology, { x: 50, y: 50 }, 16, rng)

    // Assert
    expect(result.systems).toHaveLength(16)
    expect(new Set(result.systems.map(({ star }) => toBodyCoordinates(star, STAR_ORBIT_AU))).size).toBe(16)
  })

  it.each([2, 4])("should count both distance limits and add only missing systems nearby for %i players", (count) => {
    // Arrange
    const rng = createSeededRng(42)
    const systems = [10, 15, 9, 16].map((distance) => systemTopologyGenerator({ x: 50.5 + distance, y: 50.5 }, rng))
    const topology = { width: 101, height: 101, systems }

    // Act
    const result = addMissingHomeSystems(topology, { x: 50.5, y: 50.5 }, count, rng)

    // Assert
    expect(result.systems.slice(0, 4)).toStrictEqual(systems)
    expect(result.systems).toHaveLength(count + 2)
    expect(new Set(result.systems.map(({ star }) => toBodyCoordinates(star, STAR_ORBIT_AU))).size).toBe(count + 2)
    for (const { star } of result.systems.slice(4)) {
      const distance = Math.hypot(star.x - 50.5, star.y - 50.5)
      expect(distance).toBeGreaterThanOrEqual(10)
      expect(distance).toBeLessThanOrEqual(15)
      expect(Math.min(...systems.map((system) => Math.hypot(star.x - system.star.x, star.y - system.star.y)))).toBeLessThanOrEqual(3)
    }
  })
})
