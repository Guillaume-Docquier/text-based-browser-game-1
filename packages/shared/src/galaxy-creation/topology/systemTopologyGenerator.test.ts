import { Distance, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { systemTopologyGenerator } from "#shared/galaxy-creation/topology/systemTopologyGenerator.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"

describe("systemTopologyGenerator", () => {
  it("should generate a deterministic system at the requested origin", () => {
    // Arrange
    const origin = { x: 10.5, y: 20.5 }

    // Act
    const firstSystem = systemTopologyGenerator(origin, createSeededRng())
    const secondSystem = systemTopologyGenerator(origin, createSeededRng())

    // Assert
    expect(firstSystem).toStrictEqual(secondSystem)
    expect(firstSystem.star).toMatchObject(origin)
  })

  it("should generate a system around the requested origin", () => {
    // Arrange
    const origin = { x: 10.5, y: 20.5 }

    // Act
    const system = systemTopologyGenerator(origin, createSeededRng(2))

    // Assert
    expect(system).toStrictEqual<typeof system>({
      star: expect.objectContaining(origin),
      planets: [
        expect.objectContaining({ x: expect.closeTo(origin.x), y: expect.closeTo(origin.y) }),
        expect.objectContaining({ x: expect.closeTo(origin.x), y: expect.closeTo(origin.y) }),
        expect.objectContaining({ x: expect.closeTo(origin.x), y: expect.closeTo(origin.y) }),
        expect.objectContaining({ x: expect.closeTo(origin.x), y: expect.closeTo(origin.y) }),
        expect.objectContaining({ x: expect.closeTo(origin.x), y: expect.closeTo(origin.y) }),
        expect.objectContaining({ x: expect.closeTo(origin.x), y: expect.closeTo(origin.y) }),
      ],
    })
  })

  it("should generate planets on distinct valid orbits", () => {
    // Arrange
    const origin = { x: 10.5, y: 20.5 }

    // Act
    const system = systemTopologyGenerator(origin, createSeededRng(2))
    const orbitsInAstronomicalUnits = system.planets
      .map((planet) => {
        const orbitInLightYears = Distance.create(Math.hypot(planet.x - origin.x, planet.y - origin.y), UnitOfDistance.LIGHT_YEARS)
        return Math.round(Distance.convert(orbitInLightYears, UnitOfDistance.ASTRONOMICAL_UNITS).value)
      })
      .sort((left, right) => left - right)

    // Assert
    expect(orbitsInAstronomicalUnits).toStrictEqual([5, 10, 30, 40, 45, 50])
  })
})
