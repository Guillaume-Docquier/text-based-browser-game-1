import { Distance, UnitOfDistance, type XY } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { assert, constantFrom, integer, property, uniqueArray, uuid } from "fast-check"
import { describe, expect, it } from "vitest"
import { type PlayerId, PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import type { Galaxy } from "#shared/domain/world/Galaxy.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetSize } from "#shared/domain/world/planets/PlanetSize.ts"
import { type Star, StarSchema } from "#shared/domain/world/stars/Star.ts"
import { createGalaxy } from "#shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "#shared/galaxy-creation/GalaxyCreationSettings.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"

const galaxySeed = integer()
const cases = { seed: 762, numRuns: 8, endOnFailure: true }
const players = uniqueArray(uuid({ version: 4 }), { minLength: 2, maxLength: 16 }).map((ids) =>
  ids.map((id) => typedParse(PlayerIdSchema, id)),
)
const diameter = GalaxyCreationSettings.GALAXY_DIAMETER_LIGHT_YEARS

const settings = constantFrom(GalaxyCreationSettings, {
  ...GalaxyCreationSettings,
  HOME_WORLD_DISTANCE: Distance.create(0, UnitOfDistance.LIGHT_YEARS),
  HOME_WORLD_DISTANCE_STANDARD_DEVIATION: Distance.create(0, UnitOfDistance.LIGHT_YEARS),
})

function generate(seed: number, playerIds: readonly PlayerId[] = [], galaxyCreationSettings = GalaxyCreationSettings): Galaxy {
  return createGalaxy({ galaxyCreationSettings, playerIds, rng: createSeededRng(seed) })
}

function checkGalaxy(check: (galaxy: Galaxy) => void): void {
  assert(
    property(galaxySeed, (seed) => {
      // Act
      const galaxy = generate(seed)

      // Assert
      check(galaxy)
    }),
    { ...cases, numRuns: 4, examples: [[0]] },
  )
}

function everyPlanet(galaxy: Galaxy, valid: (planet: Planet, star: Star) => boolean): boolean {
  return galaxy.systems.every(({ star, planets }) => planets.every((planet) => valid(planet, star)))
}

function inSector({ x, y }: XY, coordinates: string): boolean {
  const width = diameter / 10
  const left = Number(coordinates[1]) * width
  const bottom = Number(coordinates[0]) * width
  return x >= left && x < left + width && y >= bottom && y < bottom + width
}

function inCell({ x, y }: XY, coordinates: string): boolean {
  const left = Number(coordinates[1]) * 10 + Number(coordinates[4])
  const bottom = Number(coordinates[0]) * 10 + Number(coordinates[3])
  return x >= left && x < left + 1 && y >= bottom && y < bottom + 1
}

function touchesEdge(position: number, boundary: number, side: "lower" | "upper"): boolean {
  return side === "lower" ? position === boundary : position < boundary && boundary - position < 1e-12
}

function withinCoordinates(body: Planet | Star): boolean {
  return inSector(body, body.coordinates) && inCell(body, body.coordinates)
}

function inGalaxy({ x, y }: XY): boolean {
  return x >= 0 && x < diameter && y >= 0 && y < diameter
}

function attributeValues(
  group: PlanetBiome | PlanetSize,
  attribute: "fertility" | "metal" | "fuel" | "energy" | "area" | "maxPopulation",
): number[] {
  // Arrange
  const observed = new Set<number>()

  // Act
  checkGalaxy(({ systems }) => {
    for (const { planets } of systems) {
      for (const planet of planets) {
        if (planet.biome === group || planet.size === group) {
          observed.add(planet[attribute])
        }
      }
    }
  })
  return [...observed].sort((a, b) => a - b)
}

function assignments(galaxy: Galaxy): Map<string, PlayerId | null> {
  return new Map(galaxy.systems.flatMap(({ planets }) => planets.map((planet) => [planet.id, planet.ownerPlayerId] as const)))
}

function withoutOwners(galaxy: Galaxy): Galaxy {
  return {
    systems: galaxy.systems.map((system) => ({
      ...system,
      planets: system.planets.map((planet) => ({ ...planet, ownerPlayerId: null })),
    })),
  }
}

describe("createGalaxy", () => {
  it("GC-0001 When the player list is empty, every planet in the returned galaxy is unowned.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, (planet) => planet.ownerPlayerId === null)).toBe(true)
    })
  })

  it("GC-SYS-0002 Each system in the returned galaxy occupies a distinct one-light-year grid cell.", () => {
    checkGalaxy(({ systems }) => {
      const cells = systems.map(({ star }) => `${Math.floor(star.x)},${Math.floor(star.y)}`)
      expect(new Set(cells).size).toBe(systems.length)
    })
  })

  it("GC-PLNT-0003 With the standard galaxy settings and 1 through 16 distinct players, each supplied player owns exactly one planet.", () => {
    // Arrange
    const fullLobby = uniqueArray(uuid({ version: 4 }), { minLength: 16, maxLength: 16 })
    assert(
      property(galaxySeed, fullLobby, (seed, ids) => {
        const lobby = ids.map((id) => typedParse(PlayerIdSchema, id))
        for (let count = 1; count <= 16; count++) {
          const playerIds = lobby.slice(0, count)

          // Act
          const { systems } = generate(seed, playerIds)

          // Assert
          const owners = systems.flatMap(({ planets }) => planets.map((p) => p.ownerPlayerId)).filter((id) => id !== null)
          expect(owners.toSorted()).toStrictEqual(playerIds.toSorted())
        }
      }),
      { ...cases, numRuns: 2 },
    )
  })

  it("GC-SYS-0004 Each system has x and y coordinates greater than or equal to zero and less than the configured galaxy diameter.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star }) => inGalaxy(star))).toBe(true)
    })
  })

  it("GC-PLNT-0005 Every planet other than the supplied players’ Home Planets is unowned.", () => {
    assert(
      property(galaxySeed, players, settings, (seed, ids, galaxySettings) => {
        // Arrange
        const remaining = new Set(ids)

        // Act
        const { systems } = generate(seed, ids, galaxySettings)

        // Assert
        const owners = systems.flatMap(({ planets }) => planets.map((planet) => planet.ownerPlayerId)).filter((id) => id !== null)
        expect(owners.every((owner) => remaining.delete(owner))).toBe(true)
      }),
      cases,
    )
  })

  it("GC-0006 With the standard settings, the galaxy contains 500 through 1,000 systems, inclusive.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.length).toBeGreaterThanOrEqual(500)
      expect(systems.length).toBeLessThanOrEqual(1000)
    })
  })

  it("GC-0007 Within a single game, every star and every planet has a distinct ID. This includes star-to-planet comparisons. IDs may repeat across games.", () => {
    checkGalaxy(({ systems }) => {
      const ids = systems.flatMap(({ star, planets }) => [star.id, ...planets.map((p) => p.id)])
      expect(ids.every((id) => typeof id === "string")).toBe(true)
      expect(new Set(ids).size).toBe(ids.length)
    })
  })

  it("GC-SYS-0008 Each system contains exactly one star.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every((system) => StarSchema.safeParse(system.star).success)).toBe(true)
    })
  })

  it("GC-SYS-0009 Each system contains 3 through 7 planets, inclusive.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ planets }) => [3, 4, 5, 6, 7].includes(planets.length))).toBe(true)
    })
  })

  it("GC-SYS-0010 No two planets in the same system occupy the same orbit.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ planets }) => new Set(planets.map((p) => Number(p.coordinates.slice(6)))).size === planets.length)).toBe(true)
    })
  })

  it("GC-CORD-0011 A star’s coordinates have the form `SECTOR:SYSTEM`.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star: { coordinates } }) => /^\d{2}:\d{2}$/.test(coordinates))).toBe(true)
    })
  })

  it("GC-CORD-0012 The `SECTOR` component is a two-digit decimal number from `00` through `99`, with a leading zero for values below 10.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star: { coordinates } }) => /^\d{2}:/.test(coordinates))).toBe(true)
    })
  })

  it("GC-CORD-0013 The `SYSTEM` component is a two-digit decimal number from `00` through `99`, with a leading zero for values below 10.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star: { coordinates } }) => /:\d{2}$/.test(coordinates))).toBe(true)
    })
  })

  it("GC-CORD-0014 The galaxy map is divided into 10 equal rows and 10 equal columns of sectors.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star }) => inSector(star, star.coordinates))).toBe(true)
    })
  })

  it("GC-CORD-0015 The first `SECTOR` digit is the row containing the star’s `y` position. Rows are numbered from 0 in order of increasing `y`.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star: { y, coordinates } }) => Number(coordinates[0]) === Math.floor(y / 10))).toBe(true)
    })
  })

  it("GC-CORD-0016 The second `SECTOR` digit is the column containing the star’s `x` position. Columns are numbered from 0 in order of increasing `x`.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star: { x, coordinates } }) => Number(coordinates[1]) === Math.floor(x / 10))).toBe(true)
    })
  })

  it("GC-CORD-0017 Each sector is divided into 10 rows and 10 columns of one-light-year cells.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star }) => inCell(star, star.coordinates))).toBe(true)
    })
  })

  it("GC-CORD-0018 The first `SYSTEM` digit is the row containing the star’s `y` position within its sector. Rows are numbered from 0 in order of increasing `y` within each sector.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star: { y, coordinates } }) => Number(coordinates[3]) === Math.floor(y % 10))).toBe(true)
    })
  })

  it("GC-CORD-0019 The second `SYSTEM` digit is the column containing the star’s `x` position within its sector. Columns are numbered from 0 in order of increasing `x` within each sector.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.every(({ star: { x, coordinates } }) => Number(coordinates[4]) === Math.floor(x % 10))).toBe(true)
    })
  })

  it("GC-CORD-0020 Each sector and cell includes its lower `x` and `y` boundaries and excludes its upper `x` and `y` boundaries.", () => {
    // Arrange
    const edges = [
      { seed: 0, angle: Math.PI, axis: "x", boundary: 60, side: "lower" },
      { seed: 89, angle: 1.5 * Math.PI, axis: "y", boundary: 40, side: "lower" },
      { seed: 66, angle: 0, axis: "x", boundary: 40, side: "upper" },
      { seed: 42, angle: Math.PI / 2, axis: "y", boundary: 50, side: "upper" },
    ] as const

    for (const { seed, angle, axis, boundary, side } of edges) {
      const rng = { ...createSeededRng(seed), float: (): number => angle }

      // Act
      const galaxy = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng })

      // Assert
      const positions = galaxy.systems.flatMap(({ planets }) => planets.map((planet) => planet[axis]))
      expect(positions.some((position) => touchesEdge(position, boundary, side))).toBe(true)
      expect(everyPlanet(galaxy, withinCoordinates)).toBe(true)
      expect(galaxy.systems.every(({ star }) => withinCoordinates(star))).toBe(true)
    }
  })

  it("GC-CORD-0021 A planet’s coordinates have the form `SECTOR:SYSTEM:ORBIT`.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, ({ coordinates }) => /^\d{2}:\d{2}:\d{2}$/.test(coordinates))).toBe(true)
    })
  })

  it("GC-CORD-0022 Each planet’s `SECTOR` component equals its star’s `SECTOR` component.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, (planet, star) => planet.coordinates.slice(0, 2) === star.coordinates.slice(0, 2))).toBe(true)
    })
  })

  it("GC-CORD-0023 Each planet’s `SYSTEM` component equals its star’s `SYSTEM` component.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, (planet, star) => planet.coordinates.slice(3, 5) === star.coordinates.slice(3, 5))).toBe(true)
    })
  })

  it("GC-CORD-0024 Each planet’s position `(x, y)` lies within the sector identified by its `SECTOR` component.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, (planet) => inSector(planet, planet.coordinates))).toBe(true)
    })
  })

  it("GC-CORD-0025 Each planet’s position `(x, y)` lies within the one-light-year cell identified by its `SECTOR` and `SYSTEM` components.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, (planet) => inCell(planet, planet.coordinates))).toBe(true)
    })
  })

  it("GC-PLNT-0026 Each planet’s `x` and `y` positions are greater than or equal to zero and less than the configured galaxy diameter.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, inGalaxy)).toBe(true)
    })
  })

  it("GC-CORD-0027 The `ORBIT` component is a two-digit decimal number from `00` through `50`, inclusive, with a leading zero for values below 10.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, ({ coordinates }) => /:(?:[0-4]\d|50)$/.test(coordinates))).toBe(true)
    })
  })

  it("GC-CORD-0028 The numeric value of `ORBIT` equals the distance between the planet’s position and its star’s position, measured in astronomical units and rounded to the nearest whole AU.", () => {
    checkGalaxy((galaxy) => {
      expect(
        everyPlanet(galaxy, (planet, star) => {
          const distance = Distance.create(Math.hypot(planet.x - star.x, planet.y - star.y), UnitOfDistance.LIGHT_YEARS)
          return Number(planet.coordinates.slice(6)) === Math.round(Distance.in(distance, UnitOfDistance.ASTRONOMICAL_UNITS))
        }),
      ).toBe(true)
    })
  })

  it("GC-PLNT-0029 A generated planet name contains 1 through 36 characters, inclusive.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, ({ name }) => /^.{1,36}$/su.test(name))).toBe(true)
    })
  })

  it("GC-PLNT-0030 A generated planet name has no leading or trailing whitespace.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, ({ name }) => name.trim() === name)).toBe(true)
    })
  })

  it("GC-PLNT-0031 A generated planet name contains no null character.", () => {
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, ({ name }) => !name.includes("\0"))).toBe(true)
    })
  })

  it("GC-STAR-0032 A generated star name contains 1 through 36 characters, inclusive.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.map(({ star }) => star).every(({ name }) => /^.{1,36}$/su.test(name))).toBe(true)
    })
  })

  it("GC-STAR-0033 A generated star name has no leading or trailing whitespace.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.map(({ star }) => star).every(({ name }) => name.trim() === name)).toBe(true)
    })
  })

  it("GC-STAR-0034 A generated star name contains no null character.", () => {
    checkGalaxy(({ systems }) => {
      expect(systems.map(({ star }) => star).every(({ name }) => !name.includes("\0"))).toBe(true)
    })
  })

  it("GC-PLNT-0035 Each planet has one of four biomes. The possible biomes are Oceanic, Metallic, Frozen, and Volcanic.", () => {
    const allowed = new Set([PlanetBiome.OCEANIC, PlanetBiome.METALLIC, PlanetBiome.FROZEN, PlanetBiome.VOLCANIC])
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, (planet) => allowed.has(planet.biome))).toBe(true)
    })
  })

  it("GC-PLNT-0036 An Oceanic planet’s fertility is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.OCEANIC, "fertility")).toStrictEqual([2, 3, 4])
  })

  it("GC-PLNT-0037 An Oceanic planet’s metal is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.OCEANIC, "metal")).toStrictEqual([1, 2])
  })

  it("GC-PLNT-0038 An Oceanic planet’s fuel is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.OCEANIC, "fuel")).toStrictEqual([1, 2, 3])
  })

  it("GC-PLNT-0039 An Oceanic planet’s energy is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.OCEANIC, "energy")).toStrictEqual([1, 2])
  })

  it("GC-PLNT-0040 A Metallic planet’s fertility is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.METALLIC, "fertility")).toStrictEqual([1, 2])
  })

  it("GC-PLNT-0041 A Metallic planet’s metal is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.METALLIC, "metal")).toStrictEqual([2, 3, 4])
  })

  it("GC-PLNT-0042 A Metallic planet’s fuel is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.METALLIC, "fuel")).toStrictEqual([1, 2])
  })

  it("GC-PLNT-0043 A Metallic planet’s energy is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.METALLIC, "energy")).toStrictEqual([1, 2, 3])
  })

  it("GC-PLNT-0044 A Frozen planet’s fertility is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.FROZEN, "fertility")).toStrictEqual([1, 2])
  })

  it("GC-PLNT-0045 A Frozen planet’s metal is an integer from 1 through 3, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.FROZEN, "metal")).toStrictEqual([1, 2, 3])
  })

  it("GC-PLNT-0046 A Frozen planet’s fuel is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.FROZEN, "fuel")).toStrictEqual([2, 3, 4])
  })

  it("GC-PLNT-0047 A Frozen planet’s energy is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.FROZEN, "energy")).toStrictEqual([1, 2])
  })

  it("GC-PLNT-0048 A Volcanic planet’s fertility is an integer from 2 through 3, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.VOLCANIC, "fertility")).toStrictEqual([2, 3])
  })

  it("GC-PLNT-0049 A Volcanic planet’s metal is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.VOLCANIC, "metal")).toStrictEqual([1, 2])
  })

  it("GC-PLNT-0050 A Volcanic planet’s fuel is an integer from 1 through 2, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.VOLCANIC, "fuel")).toStrictEqual([1, 2])
  })

  it("GC-PLNT-0051 A Volcanic planet’s energy is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetBiome.VOLCANIC, "energy")).toStrictEqual([2, 3, 4])
  })

  it("GC-PLNT-0052 Each planet has one of three sizes. The possible sizes are Small, Medium, and Large.", () => {
    const allowed = new Set([PlanetSize.SMALL, PlanetSize.MEDIUM, PlanetSize.LARGE])
    checkGalaxy((galaxy) => {
      expect(everyPlanet(galaxy, (planet) => allowed.has(planet.size))).toBe(true)
    })
  })

  it("GC-PLNT-0053 A Small planet’s area is an integer from 2 through 4, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetSize.SMALL, "area")).toStrictEqual([2, 3, 4])
  })

  it("GC-PLNT-0054 A Small planet’s maximum population is an integer from 5 through 10, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetSize.SMALL, "maxPopulation")).toStrictEqual([5, 6, 7, 8, 9, 10])
  })

  it("GC-PLNT-0055 A Medium planet’s area is an integer from 4 through 7, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetSize.MEDIUM, "area")).toStrictEqual([4, 5, 6, 7])
  })

  it("GC-PLNT-0056 A Medium planet’s maximum population is an integer from 10 through 20, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetSize.MEDIUM, "maxPopulation")).toStrictEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20])
  })

  it("GC-PLNT-0057 A Large planet’s area is an integer from 7 through 11, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetSize.LARGE, "area")).toStrictEqual([7, 8, 9, 10, 11])
  })

  it("GC-PLNT-0058 A Large planet’s maximum population is an integer from 20 through 35, inclusive. The generator can produce every integer in this range.", () => {
    expect(attributeValues(PlanetSize.LARGE, "maxPopulation")).toStrictEqual([
      20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35,
    ])
  })

  it("GC-0059 The same galaxy settings, player IDs, and initial random-generator state produce the same complete galaxy.", () => {
    assert(
      property(galaxySeed, players, settings, (seed, ids, galaxySettings) => {
        // Arrange
        const original = generate(seed, ids, galaxySettings)

        // Act
        const other = generate(seed, [...ids], galaxySettings)

        // Assert
        expect(other).toStrictEqual(original)
      }),
      cases,
    )
  })

  it("GC-0060 With the same galaxy settings and initial random-generator state, reordering the player IDs preserves each player’s Home Planet assignment.", () => {
    assert(
      property(galaxySeed, players, settings, (seed, ids, galaxySettings) => {
        // Arrange
        const original = generate(seed, ids, galaxySettings)

        // Act
        const other = generate(seed, ids.toReversed(), galaxySettings)

        // Assert
        expect(assignments(other)).toStrictEqual(assignments(original))
      }),
      cases,
    )
  })

  it("GC-0061 With the same galaxy settings and initial random-generator state, changing the player list can change only planet ownership.", () => {
    assert(
      property(galaxySeed, players, settings, (seed, ids, galaxySettings) => {
        // Arrange
        const original = generate(seed, ids, galaxySettings)

        // Act
        const other = generate(seed, ids.slice(1), galaxySettings)
        const empty = generate(seed, [], galaxySettings)

        // Assert
        expect(withoutOwners(other)).toStrictEqual(withoutOwners(original))
        expect(withoutOwners(empty)).toStrictEqual(withoutOwners(original))
      }),
      cases,
    )
  })
})
