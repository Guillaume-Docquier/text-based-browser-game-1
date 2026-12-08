import { Assert } from "@guillaume-docquier/tools-ts"
import { integer, property, assert } from "fast-check"
import { describe, expect, it } from "vitest"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/Ship.ts"
import { SUN_ID } from "#shared/domain/world/Sol.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { SHIP_TEMPLATES } from "./shipDefinitions.ts"
import { quoteTravel } from "./travel.ts"
import { inSurveyRange, canSeeShip, inCurrentVision, locateShips, scanSources } from "./vision.ts"

describe("position scanning", () => {
  it("should meet VIS-0001 When a body or ship is at most 3 LY from an owned planet or at most 1.5 LY from the current position of an owned ship, it is in that player’s current vision. Use the union of all the player’s sources, and keep every ship’s scan radius independent of its type and cargo.", () => {
    const owner = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
    const guest = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000002")
    const base = createPlanetStub({ id: "home", ownerPlayerId: owner, x: 0, y: 0 })
    const station = createStarStub({ id: "outpost", x: 11, y: 0 })
    const outpost = createPlanetStub({ id: "far", ownerPlayerId: guest, x: 70, y: 0 })
    const ship = { ownerPlayerId: owner, id: ShipIdSchema.parse("T-01"), planetId: null, starId: station.id, trip: null }
    assert(
      property(integer({ min: -100, max: 100 }), integer({ min: -100, max: 100 }), (x, y) => {
        const planets = [{ ...base, x, y }, outpost]
        const stars = [{ ...station, x: x + 11, y }]
        for (const template of Object.values(SHIP_TEMPLATES)) {
          for (const cargo of [[], [1]].filter((items) => items.length <= template.cargoSize)) {
            const here = locateShips([{ ...ship, ...template, cargo }], planets, stars)
            const sources = scanSources(owner, planets, here)
            expect(inCurrentVision({ x: x + 3, y }, sources)).toBe(true)
            expect(inCurrentVision({ x: x + 3.00001, y }, sources)).toBe(false)
            expect(inCurrentVision({ x: x + 11, y: y + 1.5 }, sources)).toBe(true)
            expect(inCurrentVision({ x: x + 11, y: y + 1.50001 }, sources)).toBe(false)
            expect(inCurrentVision({ x: x + 2.2, y: y + 2.2 }, sources)).toBe(false)
            expect(inCurrentVision({ x: x + 12.1, y: y + 1.1 }, sources)).toBe(false)
            expect(scanSources(owner, planets, here)).toStrictEqual(sources)
          }
        }
      }),
    )
    for (const radius of [1.5, 3]) {
      const sources = [{ x: 0, y: 0, radius }]
      expect(inCurrentVision({ x: -radius, y: 1e-8 }, sources)).toBe(false)
      expect(inCurrentVision({ x: -radius, y: 0 }, sources)).toBe(true)
      expect(inCurrentVision({ x: -radius, y: Number.MIN_VALUE }, sources)).toBe(false)
    }
    expect(inCurrentVision({ x: 2.1, y: 0 }, [{ x: 0.6, y: 0, radius: 1.5 }])).toBe(false)
    const route = quoteTravel({ ...base, kind: "planet" }, { ...outpost, kind: "planet" }, SHIP_TEMPLATES.TRANSPORT, [])
    const [underway, foreign] = locateShips(
      [
        { ...ship, trip: { route, completedTurns: 2 }, starId: null },
        { ...ship, ownerPlayerId: guest, starId: null, planetId: outpost.id },
      ],
      [base, outpost],
      [station],
    )
    expect(underway?.position).toStrictEqual({ x: 8, y: 0 })
    expect(foreign?.position).toStrictEqual({ x: 70, y: 0 })
    const sources = scanSources(
      owner,
      [base, outpost],
      locateShips([{ ...ship, trip: { route, completedTurns: 2 }, starId: null }], [base, outpost], [station]),
    )
    expect(inCurrentVision({ x: 4, y: 0 }, sources)).toBe(false)
    expect(inCurrentVision({ x: 9.5, y: 0 }, sources)).toBe(true)
    const [atSun] = locateShips([{ ...ship, ownerPlayerId: guest, starId: SUN_ID }], [base], [{ ...station, id: SUN_ID }])
    Assert.isDefined(atSun)
    Assert.isDefined(foreign)
    Assert.isDefined(underway)
    const mixed = scanSources(owner, [base, outpost], [foreign, underway])
    expect(inCurrentVision(foreign.position, mixed)).toBe(false)
    expect(canSeeShip(atSun, [])).toBe(true)
    expect(canSeeShip(foreign, sources)).toBe(false)
    expect(canSeeShip(underway, sources)).toBe(true)
  })

  it("should meet VIS-0002 When an owned ship travels during resolution, survey every planet at shortest distance at most 1.5 LY from the actual segment the ship traveled that turn, including endpoints and the exact radius boundary.", () => {
    for (const length of [Math.sqrt(16 / 1.25), Math.SQRT2]) {
      const start = { x: 0, y: 0 },
        end = { x: length, y: 0 }
      for (const [height, visible] of [
        [1.5, true],
        [1.5 - Number.EPSILON, true],
        [1.5 + Number.EPSILON, false],
      ] as const) {
        expect(inSurveyRange({ x: length / 2, y: height }, start, end)).toBe(visible)
        expect(inSurveyRange({ x: length / 2, y: -height }, start, end)).toBe(visible)
        expect(inSurveyRange({ x: height, y: length / 2 }, start, { x: 0, y: length })).toBe(visible)
      }
      expect(inSurveyRange({ x: -1.5, y: 1e-8 }, start, end)).toBe(false)
      expect(inSurveyRange({ x: -1.5, y: 1e-8 }, end, start)).toBe(false)
    }
    assert(
      property(integer({ min: -50, max: 100 }), integer({ min: -50, max: 100 }), integer({ min: 1, max: 24 }), (x, y, n) => {
        // Arrange
        const start = { x, y },
          end = { x: x + 3 * n, y: y + 4 * n }
        const edge = { x, y: y + 2.5 }
        const outside = { x, y: y + 2.5000001 }
        // Act & Assert
        expect(inSurveyRange(edge, start, end)).toBe(true)
        expect(inSurveyRange(edge, end, start)).toBe(true)
        expect(inSurveyRange(outside, start, end)).toBe(false)
        expect(inSurveyRange(outside, end, start)).toBe(false)
        expect(inSurveyRange({ x: x - 1.5, y }, start, end)).toBe(true)
        expect(inSurveyRange({ x: x - 1.50001, y }, start, end)).toBe(false)
        expect(inSurveyRange({ x: end.x + 1.5, y: end.y }, start, end)).toBe(true)
        expect(inSurveyRange({ x: end.x + 1.50001, y: end.y }, start, end)).toBe(false)
        expect(inSurveyRange({ x, y: y + 1.5 }, start, start)).toBe(true)
        expect(inSurveyRange({ x, y: y + 1.50001 }, start, start)).toBe(false)
      }),
    )
  })

  it("should reject an invalid stored ship location", () => {
    const ship = {
      id: ShipIdSchema.parse("T-01"),
      ownerPlayerId: PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001"),
      planetId: null,
      starId: null,
      trip: null,
    }
    expect(() => locateShips([ship], [], [])).toThrow("Ship station is missing")
  })
})
