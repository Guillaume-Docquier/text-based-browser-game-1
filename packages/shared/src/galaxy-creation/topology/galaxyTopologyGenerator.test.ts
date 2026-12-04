import { Distance, type Rng, UnitOfDistance, type XY } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { galaxyTopologyGenerator } from "#shared/galaxy-creation/topology/galaxyTopologyGenerator.ts"
import { spiralGenerator } from "#shared/galaxy-creation/topology/patterns/spiralGenerator.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"

describe("galaxyTopologyGenerator", () => {
  const radius = Distance.in(Distance.create(50, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS)

  it("should leave room for a full orbit at both exclusive upper edges after pruning", () => {
    // Arrange
    const nearEdge = 100 - radius / 2

    // Act
    const galaxy = galaxyTopologyGenerator({
      size: 100,
      rng: createSeededRng(),
      pointsGenerator: () => [
        { x: 99.5, y: 99.5 },
        { x: nearEdge, y: nearEdge },
      ],
    })

    // Assert
    expect(galaxy.systems).toHaveLength(1)
    for (const { star } of galaxy.systems) {
      for (const axis of [star.x, star.y]) {
        expect(axis + radius).toBeLessThan(100)
        expect(axis + radius).toBeCloseTo(100, 12)
      }
    }
  })

  it("should create a square galaxy and generate systems from points", () => {
    // Act
    const galaxy = galaxyTopologyGenerator({
      size: 10,
      rng: createSeededRng(),
      pointsGenerator: ({ size }) => {
        expect(size).toBe(10)
        return [
          { x: 1.25, y: 2.5 },
          { x: 8.75, y: 9.25 },
        ]
      },
    })

    // Assert
    expect(galaxy).toStrictEqual<typeof galaxy>({
      width: 10,
      height: 10,
      systems: [
        {
          star: { x: 1.25, y: 2.5 },
          planets: expect.any(Array),
        },
        {
          star: { x: 8.75, y: 9.25 },
          planets: expect.any(Array),
        },
      ],
    })
  })

  it("should remove points outside every galaxy boundary", () => {
    // Act
    const galaxy = galaxyTopologyGenerator({
      size: 10,
      rng: createSeededRng(),
      pointsGenerator: () => [
        { x: 0, y: 0 },
        { x: 9.999, y: 9.999 },
        { x: -0.001, y: 5 },
        { x: 10, y: 5 },
        { x: 5, y: -0.001 },
        { x: 5, y: 10 },
      ],
    })

    // Assert
    expect(galaxy.systems).toStrictEqual<typeof galaxy.systems>([
      {
        star: { x: radius, y: radius },
        planets: expect.any(Array),
      },
      {
        star: { x: 9.999, y: 9.999 },
        planets: expect.any(Array),
      },
    ])
  })

  it("should keep at most one system per grid cell", () => {
    // Act
    const galaxy = galaxyTopologyGenerator({
      size: 10,
      rng: createSeededRng(),
      pointsGenerator: () => [
        { x: 1.1, y: 2.1 },
        { x: 1.9, y: 2.9 },
        { x: 2, y: 2 },
      ],
    })

    // Assert
    expect(galaxy.systems).toStrictEqual<typeof galaxy.systems>([
      {
        star: { x: 1.9, y: 2.9 },
        planets: expect.any(Array),
      },
      {
        star: { x: 2 + radius, y: 2 + radius },
        planets: expect.any(Array),
      },
    ])
  })

  const spiralPoints = ({ size: galaxySize, rng }: { size: number; rng: Rng }): XY[] =>
    spiralGenerator({
      origin: { x: galaxySize / 2, y: galaxySize / 2 },
      radius: galaxySize / 2,
      nbPoints: 1_000,
      rng,
    })

  it("should occupy more than 85 of the 100 sectors on average", () => {
    // Arrange
    const seeds = Array.from({ length: 20 }, (_, seed) => seed)

    // Act
    const sectorCounts = seeds.map((seed) => {
      const galaxy = galaxyTopologyGenerator({ size: 100, pointsGenerator: spiralPoints, rng: createSeededRng(seed) })
      return new Set(galaxy.systems.map(({ star }) => `${Math.floor(star.x / 10)},${Math.floor(star.y / 10)}`)).size
    })

    // Assert
    const average = sectorCounts.reduce((sum, count) => sum + count, 0) / seeds.length
    expect(average).toBeGreaterThan(85)
  })

  it("should generate a deterministic galaxy using the spiral generator", () => {
    // Arrange
    const size = 100
    const pointsGenerator = spiralPoints

    // Act
    const firstGalaxy = galaxyTopologyGenerator({ size, pointsGenerator, rng: createSeededRng() })
    const secondGalaxy = galaxyTopologyGenerator({ size, pointsGenerator, rng: createSeededRng() })

    // Assert
    expect(firstGalaxy.systems.length).toBeGreaterThan(0)
    expect(secondGalaxy).toStrictEqual(firstGalaxy)
  })

  it("should match the default realistic spiral galaxy", () => {
    // Arrange
    const size = 100
    const rng = createSeededRng(1234)

    // Act
    const galaxy = galaxyTopologyGenerator({
      size,
      pointsGenerator: () =>
        spiralGenerator({
          origin: { x: size / 2, y: size / 2 },
          radius: size / 2,
          nbPoints: 1_000,
          rng,
          options: { armCount: 6, armRadius: 12 },
        }),
      rng,
    })

    // Assert
    expect(galaxy).toMatchSnapshot()
  })
})
