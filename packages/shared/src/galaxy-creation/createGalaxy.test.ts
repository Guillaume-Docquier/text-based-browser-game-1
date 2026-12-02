import { Distance, UnitOfDistance } from "@guillaume-docquier/tools-ts"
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

function checkStars(check: (star: Star) => void): void {
  checkGalaxy(({ systems }) => {
    for (const { star } of systems) {
      check(star)
    }
  })
}

function checkPlanets(check: (planet: Planet, star: Star) => void): void {
  checkGalaxy(({ systems }) => {
    for (const { star, planets } of systems) {
      for (const planet of planets) {
        check(planet, star)
      }
    }
  })
}

function bodyLabel(body: Star | Planet): string {
  const kind = "ownerPlayerId" in body ? "planet" : "star"
  return `${kind} ${body.id} at ${body.coordinates}`
}

function boundsViolation(body: Star | Planet, left: number, bottom: number, width: number): object | undefined {
  for (const [axis, lower] of [
    ["x", left],
    ["y", bottom],
  ] as const) {
    const upper = lower + width
    const actual = body[axis]
    if (!(actual >= lower && actual < upper)) {
      return { body: bodyLabel(body), axis, expected: `[${lower}, ${upper})`, actual }
    }
  }
  return undefined
}

function sectorViolation(body: Star | Planet): object | undefined {
  const width = diameter / 10
  return boundsViolation(body, Number(body.coordinates[1]) * width, Number(body.coordinates[0]) * width, width)
}

function cellViolation(body: Star | Planet): object | undefined {
  const left = Number(body.coordinates[1]) * 10 + Number(body.coordinates[4])
  const bottom = Number(body.coordinates[0]) * 10 + Number(body.coordinates[3])
  return boundsViolation(body, left, bottom, 1)
}

function firstCollision<T, K>(items: Iterable<T>, key: (item: T) => K): { key: K; first: T; second: T } | undefined {
  const seen = new Map<K, T>()
  for (const item of items) {
    const value = key(item)
    const first = seen.get(value)
    if (first !== undefined) {
      return { key: value, first, second: item }
    }
    seen.set(value, item)
  }
  return undefined
}

function starSchemaFailure(result: ReturnType<typeof StarSchema.safeParse>, actual: unknown): object | undefined {
  if (result.success) {
    return undefined
  }
  return { expected: "one star matching StarSchema", actual, issues: result.error.issues }
}

function* galaxyParts({ systems, ...galaxy }: Galaxy): Generator<readonly [string, unknown]> {
  yield ["galaxy", galaxy]
  yield ["system count", systems.length]
  for (const [index, { star, planets, ...system }] of systems.entries()) {
    const path = `system[${index}]`
    yield [path, system]
    yield [`${path} ${bodyLabel(star)}`, star]
    yield [`${path} ${bodyLabel(star)} planet count`, planets.length]
    for (const [planetIndex, planet] of planets.entries()) {
      yield [`${path}.planets[${planetIndex}] ${bodyLabel(planet)}`, planet]
    }
  }
}

function* correspondingParts(reference: Galaxy, actual: Galaxy): Generator<{ location: string; expected: unknown; actual: unknown }> {
  const generated = galaxyParts(actual)
  for (const [location, expected] of galaxyParts(reference)) {
    const next = generated.next()
    yield { location, expected, actual: next.done === true ? undefined : next.value[1] }
  }
}

function missingEdgeWitness(planets: Planet[], axis: "x" | "y", boundary: number, side: "lower" | "upper"): object | undefined {
  let closest: Planet | undefined
  for (const planet of planets) {
    const value = planet[axis]
    const touches = side === "lower" ? value === boundary : value < boundary && boundary - value < 1e-12
    if (touches) {
      return undefined
    }
    if (closest === undefined || Math.abs(value - boundary) < Math.abs(closest[axis] - boundary)) {
      closest = planet
    }
  }
  const expected = side === "lower" ? boundary : `within 1e-12 below ${boundary}`
  return { axis, expected, closestPlanet: closest?.id, actual: closest?.[axis], planetCount: planets.length }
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
    ...galaxy,
    systems: galaxy.systems.map((system) => ({
      ...system,
      planets: system.planets.map((planet) => ({ ...planet, ownerPlayerId: null })),
    })),
  }
}

describe("createGalaxy", () => {
  it("GC-0001 When the player list is empty, every planet in the returned galaxy is unowned.", () => {
    checkPlanets((planet) => {
      expect(planet.ownerPlayerId, bodyLabel(planet)).toBeNull()
    })
  })

  it("GC-SYS-0002 Each system in the returned galaxy occupies a distinct one-light-year grid cell.", () => {
    checkGalaxy(({ systems }) => {
      const occupied = systems.map(({ star }) => ({ starId: star.id, cell: `${Math.floor(star.x)},${Math.floor(star.y)}` }))
      expect(
        firstCollision(occupied, (entry) => entry.cell),
        "Each grid cell may contain only one star",
      ).toBeUndefined()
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
    checkStars((star) => {
      expect(boundsViolation(star, 0, 0, diameter), "Star must be inside the galaxy").toBeUndefined()
    })
  })

  it("GC-PLNT-0005 Every planet other than the supplied players’ Home Planets is unowned.", () => {
    assert(
      property(galaxySeed, players, settings, (seed, ids, galaxySettings) => {
        // Act
        const { systems } = generate(seed, ids, galaxySettings)

        // Assert
        const owned = systems.flatMap(({ planets }) =>
          planets.filter((planet) => planet.ownerPlayerId !== null).map(({ id, ownerPlayerId }) => ({ planetId: id, ownerPlayerId })),
        )
        for (const planet of owned) {
          expect(ids, `planet ${planet.planetId} has unknown owner ${planet.ownerPlayerId}`).toContain(planet.ownerPlayerId)
        }
        expect(
          firstCollision(owned, (planet) => planet.ownerPlayerId),
          "Each supplied player may own only one Home Planet",
        ).toBeUndefined()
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
      const bodies = systems.flatMap(({ star, planets }, index) => [
        { id: star.id, location: `system[${index}].star ${star.coordinates}` },
        ...planets.map((planet, i) => ({ id: planet.id, location: `system[${index}].planets[${i}] ${planet.coordinates}` })),
      ])
      for (const body of bodies) {
        expect(body.id, body.location).toBeTypeOf("string")
      }
      expect(
        firstCollision(bodies, (body) => body.id),
        "Each body must have a unique ID",
      ).toBeUndefined()
    })
  })

  it("GC-SYS-0008 Each system contains exactly one star.", () => {
    checkGalaxy(({ systems }) => {
      for (const [index, system] of systems.entries()) {
        const result = StarSchema.safeParse(system.star)
        const failure = starSchemaFailure(result, system.star)
        expect(failure, `system[${index}].star must be a valid star`).toBeUndefined()
      }
    })
  })

  it("GC-SYS-0009 Each system contains 3 through 7 planets, inclusive.", () => {
    checkGalaxy(({ systems }) => {
      for (const { star, planets } of systems) {
        expect(planets.length, bodyLabel(star)).toBeGreaterThanOrEqual(3)
        expect(planets.length, bodyLabel(star)).toBeLessThanOrEqual(7)
      }
    })
  })

  it("GC-SYS-0010 No two planets in the same system occupy the same orbit.", () => {
    checkGalaxy(({ systems }) => {
      for (const { star, planets } of systems) {
        const orbits = planets.map((planet) => ({ planetId: planet.id, orbit: Number(planet.coordinates.slice(6)) }))
        expect(
          firstCollision(orbits, (entry) => entry.orbit),
          `Each orbit around ${bodyLabel(star)} may contain only one planet`,
        ).toBeUndefined()
      }
    })
  })

  it("GC-CORD-0011 A star’s coordinates have the form `SECTOR:SYSTEM`.", () => {
    checkStars((star) => {
      expect(star.coordinates, `${bodyLabel(star)} coordinates`).toStrictEqual(expect.stringMatching(/^\d{2}:\d{2}$/))
    })
  })

  it("GC-CORD-0012 The `SECTOR` component is a two-digit decimal number from `00` through `99`, with a leading zero for values below 10.", () => {
    checkStars((star) => {
      expect(star.coordinates.split(":")[0], `${bodyLabel(star)} sector`).toStrictEqual(expect.stringMatching(/^\d{2}$/))
    })
  })

  it("GC-CORD-0013 The `SYSTEM` component is a two-digit decimal number from `00` through `99`, with a leading zero for values below 10.", () => {
    checkStars((star) => {
      expect(star.coordinates.split(":")[1], `${bodyLabel(star)} system`).toStrictEqual(expect.stringMatching(/^\d{2}$/))
    })
  })

  it("GC-CORD-0014 The galaxy map is divided into 10 equal rows and 10 equal columns of sectors.", () => {
    checkStars((star) => {
      expect(sectorViolation(star), "star must be inside its sector").toBeUndefined()
    })
  })

  it("GC-CORD-0015 The first `SECTOR` digit is the row containing the star’s `y` position. Rows are numbered from 0 in order of increasing `y`.", () => {
    checkStars((star) => {
      expect(star.coordinates[0], `${bodyLabel(star)} sector row at y=${star.y}`).toBe(String(Math.floor(star.y / 10)))
    })
  })

  it("GC-CORD-0016 The second `SECTOR` digit is the column containing the star’s `x` position. Columns are numbered from 0 in order of increasing `x`.", () => {
    checkStars((star) => {
      expect(star.coordinates[1], `${bodyLabel(star)} sector column at x=${star.x}`).toBe(String(Math.floor(star.x / 10)))
    })
  })

  it("GC-CORD-0017 Each sector is divided into 10 rows and 10 columns of one-light-year cells.", () => {
    checkStars((star) => {
      expect(cellViolation(star), "star must be inside its cell").toBeUndefined()
    })
  })

  it("GC-CORD-0018 The first `SYSTEM` digit is the row containing the star’s `y` position within its sector. Rows are numbered from 0 in order of increasing `y` within each sector.", () => {
    checkStars((star) => {
      expect(star.coordinates[3], `${bodyLabel(star)} cell row at y=${star.y}`).toBe(String(Math.floor(star.y % 10)))
    })
  })

  it("GC-CORD-0019 The second `SYSTEM` digit is the column containing the star’s `x` position within its sector. Columns are numbered from 0 in order of increasing `x` within each sector.", () => {
    checkStars((star) => {
      expect(star.coordinates[4], `${bodyLabel(star)} cell column at x=${star.x}`).toBe(String(Math.floor(star.x % 10)))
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
      const edge = `seed ${seed}, ${side} ${axis} boundary ${boundary}`
      const planets = galaxy.systems.flatMap((system) => system.planets)
      expect(missingEdgeWitness(planets, axis, boundary, side), edge).toBeUndefined()
      for (const { star, planets: orbiting } of galaxy.systems) {
        for (const body of [star, ...orbiting]) {
          expect(sectorViolation(body), `${edge}, sector`).toBeUndefined()
          expect(cellViolation(body), `${edge}, cell`).toBeUndefined()
        }
      }
    }
  })

  it("GC-CORD-0021 A planet’s coordinates have the form `SECTOR:SYSTEM:ORBIT`.", () => {
    checkPlanets((planet) => {
      expect(planet.coordinates, `${bodyLabel(planet)} coordinates`).toStrictEqual(expect.stringMatching(/^\d{2}:\d{2}:\d{2}$/))
    })
  })

  it("GC-CORD-0022 Each planet’s `SECTOR` component equals its star’s `SECTOR` component.", () => {
    checkPlanets((planet, star) => {
      expect(planet.coordinates.split(":")[0], `${bodyLabel(planet)} sector must match ${bodyLabel(star)}`).toBe(
        star.coordinates.split(":")[0],
      )
    })
  })

  it("GC-CORD-0023 Each planet’s `SYSTEM` component equals its star’s `SYSTEM` component.", () => {
    checkPlanets((planet, star) => {
      expect(planet.coordinates.split(":")[1], `${bodyLabel(planet)} system must match ${bodyLabel(star)}`).toBe(
        star.coordinates.split(":")[1],
      )
    })
  })

  it("GC-CORD-0024 Each planet’s position `(x, y)` lies within the sector identified by its `SECTOR` component.", () => {
    checkPlanets((planet) => {
      expect(sectorViolation(planet), "planet must be inside its sector").toBeUndefined()
    })
  })

  it("GC-CORD-0025 Each planet’s position `(x, y)` lies within the one-light-year cell identified by its `SECTOR` and `SYSTEM` components.", () => {
    checkPlanets((planet) => {
      expect(cellViolation(planet), "planet must be inside its cell").toBeUndefined()
    })
  })

  it("GC-PLNT-0026 Each planet’s `x` and `y` positions are greater than or equal to zero and less than the configured galaxy diameter.", () => {
    checkPlanets((planet) => {
      expect(boundsViolation(planet, 0, 0, diameter), "planet must be inside its galaxy").toBeUndefined()
    })
  })

  it("GC-CORD-0027 The `ORBIT` component is a two-digit decimal number from `00` through `50`, inclusive, with a leading zero for values below 10.", () => {
    checkPlanets((planet) => {
      expect(planet.coordinates.split(":")[2], `${bodyLabel(planet)} orbit`).toStrictEqual(expect.stringMatching(/^(?:[0-4]\d|50)$/))
    })
  })

  it("GC-CORD-0028 The numeric value of `ORBIT` equals the distance between the planet’s position and its star’s position, measured in astronomical units and rounded to the nearest whole AU.", () => {
    checkPlanets((planet, star) => {
      const distance = Distance.create(Math.hypot(planet.x - star.x, planet.y - star.y), UnitOfDistance.LIGHT_YEARS)
      const roundedAU = Math.round(Distance.in(distance, UnitOfDistance.ASTRONOMICAL_UNITS))
      expect(Number(planet.coordinates.slice(6)), `${bodyLabel(planet)} orbit in AU around ${bodyLabel(star)}`).toBe(roundedAU)
    })
  })

  it("GC-PLNT-0029 A generated planet name contains 1 through 36 characters, inclusive.", () => {
    checkPlanets((planet) => {
      const label = `${bodyLabel(planet)} name ${JSON.stringify(planet.name)}`
      const length = Array.from(planet.name).length
      expect(length, label).toBeGreaterThanOrEqual(1)
      expect(length, label).toBeLessThanOrEqual(36)
    })
  })

  it("GC-PLNT-0030 A generated planet name has no leading or trailing whitespace.", () => {
    checkPlanets((planet) => {
      const label = `${bodyLabel(planet)} name ${JSON.stringify(planet.name)}`
      expect(planet.name, label).toBe(planet.name.trim())
    })
  })

  it("GC-PLNT-0031 A generated planet name contains no null character.", () => {
    checkPlanets((planet) => {
      const label = `${bodyLabel(planet)} name ${JSON.stringify(planet.name)}`
      expect(planet.name.indexOf("\0"), `${label} first null character index`).toBe(-1)
    })
  })

  it("GC-STAR-0032 A generated star name contains 1 through 36 characters, inclusive.", () => {
    checkStars((star) => {
      const label = `${bodyLabel(star)} name ${JSON.stringify(star.name)}`
      const length = Array.from(star.name).length
      expect(length, label).toBeGreaterThanOrEqual(1)
      expect(length, label).toBeLessThanOrEqual(36)
    })
  })

  it("GC-STAR-0033 A generated star name has no leading or trailing whitespace.", () => {
    checkStars((star) => {
      const label = `${bodyLabel(star)} name ${JSON.stringify(star.name)}`
      expect(star.name, label).toBe(star.name.trim())
    })
  })

  it("GC-STAR-0034 A generated star name contains no null character.", () => {
    checkStars((star) => {
      const label = `${bodyLabel(star)} name ${JSON.stringify(star.name)}`
      expect(star.name.indexOf("\0"), `${label} first null character index`).toBe(-1)
    })
  })

  it("GC-PLNT-0035 Each planet has one of four biomes. The possible biomes are Oceanic, Metallic, Frozen, and Volcanic.", () => {
    const allowed = [PlanetBiome.OCEANIC, PlanetBiome.METALLIC, PlanetBiome.FROZEN, PlanetBiome.VOLCANIC]
    checkPlanets((planet) => {
      expect(allowed, `${bodyLabel(planet)} biome ${planet.biome}`).toContain(planet.biome)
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
    const allowed = [PlanetSize.SMALL, PlanetSize.MEDIUM, PlanetSize.LARGE]
    checkPlanets((planet) => {
      expect(allowed, `${bodyLabel(planet)} size ${planet.size}`).toContain(planet.size)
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
        for (const part of correspondingParts(original, other)) {
          expect(part.actual, part.location).toStrictEqual(part.expected)
        }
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
        const reference = withoutOwners(original)
        for (const [label, changed] of [
          ["removed one player", other],
          ["removed all players", empty],
        ] as const) {
          for (const part of correspondingParts(reference, withoutOwners(changed))) {
            expect(part.actual, `${label}, ${part.location}`).toStrictEqual(part.expected)
          }
        }
      }),
      cases,
    )
  })
})
