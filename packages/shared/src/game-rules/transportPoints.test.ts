import { array, assert, integer, property, tuple } from "fast-check"
import { describe, expect, it } from "vitest"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { ItemIdSchema, type Item, type Metal } from "#shared/domain/world/Item.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { transportPoints, ZERO_POINTS, PointFractionSchema, type PointFraction } from "./transportPoints.ts"

const alice = createPlayerStub().id
const bob = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002" }).id
const deliverer = createPlayerStub({ id: "00000000-0000-4000-8000-000000000003" }).id
const origin = PlanetIdSchema.parse("colony")
function leg(playerId: PlayerId, distance: number, turn = 1): Metal["haulHistory"][number] {
  return { turn, playerId, distance }
}
function metal(id: string, haulHistory: Metal["haulHistory"]): Metal {
  return {
    type: "METAL",
    id: ItemIdSchema.parse(id),
    mass: 1,
    originPlanetId: origin,
    originSite: 2,
    producedTurn: 1,
    producerPlayerId: alice,
    haulHistory,
  }
}
function alloy(components: Metal[], haulHistory: Metal["haulHistory"]): Item {
  return {
    type: "ALLOY",
    id: ItemIdSchema.parse("alloy"),
    mass: 1,
    originPlanetId: origin,
    originSite: 3,
    producedTurn: 4,
    refinerPlayerId: bob,
    components,
    haulHistory,
  }
}
function deliver(item: Item, playerId = deliverer): Item {
  return { ...item, delivery: { playerId, turn: 100 } }
}
function expectShare(points: ReadonlyMap<PlayerId, PointFraction>, id: PlayerId, numerator: number, denominator: number): void {
  const share = points.get(id) ?? ZERO_POINTS
  expect(BigInt(share.numerator) * BigInt(denominator)).toBe(BigInt(numerator) * BigInt(share.denominator))
}
const distance = integer({ min: 1, max: 1000 })

describe("transport points", () => {
  it("should meet HAUL-0001 When a delivered metal has positive recorded hauling distance, allocate its one transport point among its haulers in proportion to their actual recorded LY for that item.", () => {
    assert(
      property(array(tuple(distance, distance), { minLength: 1, maxLength: 12 }), (pairs) => {
        // Arrange
        const legs = pairs.flatMap(([a, b], i) => [leg(alice, a, i * 2 + 1), leg(bob, b, i * 2 + 2)])
        const a = pairs.reduce((sum, [value]) => sum + value, 0),
          b = pairs.reduce((sum, [, value]) => sum + value, 0)
        // Act
        const points = transportPoints([deliver(metal("delivered", legs)), metal("legacy", legs)])
        // Assert
        expectShare(points, alice, a, a + b)
        expectShare(points, bob, b, a + b)
        expect(points.has(deliverer)).toBe(false)
      }),
    )
  })

  it("should meet HAUL-0002 When a delivered alloy has positive weighted distance, allocate its six transport points in proportion to each hauler’s recorded LY across its component histories plus the hauler's LY on the alloy multiplied by its component count.", () => {
    const pair = tuple(distance, distance)
    const weights = tuple(pair, pair, pair, pair)
    assert(
      property(weights, distance, distance, (sources, aliceAlloy, bobAlloy) => {
        // Arrange
        const components = sources.map(([first, second], i) => metal("source-" + i, [leg(alice, first), leg(bob, second, 2)]))
        const shipment = deliver(alloy(components, [leg(alice, aliceAlloy, 5), leg(bob, bobAlloy, 6)]))
        const a = sources.reduce((sum, [first]) => sum + first, 4 * aliceAlloy),
          b = sources.reduce((sum, [, second]) => sum + second, 4 * bobAlloy)
        // Act
        const points = transportPoints([shipment])
        // Assert
        expectShare(points, alice, 6 * a, a + b)
        expectShare(points, bob, 6 * b, a + b)
        expect(points.has(deliverer)).toBe(false)
      }),
    )
  })

  it("should meet HAUL-0003 When a delivery has no positive hauling distance, allocate its whole transport pool to the delivering ship’s owner. Other delivered items in the same turn use their own histories independently.", () => {
    // Arrange
    const inputs = [1, 2, 3, 4].map((i) => metal("old-" + i, []))
    const shipments = [
      deliver(alloy(inputs, [])),
      deliver(metal("local", []), bob),
      deliver(metal("carried", [leg(alice, Number.MIN_VALUE)])),
      metal("unproven", []),
    ]
    // Act
    const points = transportPoints(shipments)
    // Assert
    expect(points).toStrictEqual(
      new Map([
        [deliverer, { numerator: "6", denominator: "1" }],
        [bob, { numerator: "1", denominator: "1" }],
        [alice, { numerator: "1", denominator: "1" }],
      ]),
    )
    expect(transportPoints(structuredClone(shipments.toReversed()))).toStrictEqual(points)
  })

  it("should award the four one-LY inputs and the two-LY alloy haul two and four points", () => {
    // Arrange
    const components = [1, 2, 3, 4].map((i) => metal("input-" + i, [leg(alice, 1)]))
    // Act
    const points = transportPoints([deliver(alloy(components, [leg(bob, 2, 5)]))])
    // Assert
    expect(points.get(alice)).toStrictEqual({ numerator: "2", denominator: "1" })
    expect(points.get(bob)).toStrictEqual({ numerator: "4", denominator: "1" })
  })

  it("should preserve decimal leg weights and exact equality across different delivery orders", () => {
    // Arrange
    const first = deliver(metal("first", [leg(alice, 0.1), leg(alice, 0.2, 2), leg(bob, 0.3, 3)]))
    const second = deliver(metal("second", [leg(alice, 1e-15), leg(bob, 2e-15, 2)]))
    const third = deliver(metal("third", [leg(alice, 2), leg(bob, 1, 2)]))
    const near = deliver(metal("near", [leg(alice, 0.30000000000000004), leg(bob, 0.3, 2)]))
    // Act
    const points = transportPoints([first, second, third])
    const nearMiss = transportPoints([near])
    // Assert
    expect(points.get(alice)).toStrictEqual({ numerator: "3", denominator: "2" })
    expect(points.get(bob)).toStrictEqual(points.get(alice))
    expect(transportPoints([third, first, second])).toStrictEqual(points)
    expect(nearMiss.get(alice)).toStrictEqual({ numerator: "7500000000000001", denominator: "15000000000000001" })
    expect(nearMiss.get(bob)).toStrictEqual({ numerator: "7500000000000000", denominator: "15000000000000001" })
  })

  it("should serialize nonnegative integer numerators and positive integer denominators", () => {
    // Arrange
    const invalid = ["", "-1", "01", "1a", "a1", "1.1"]
    // Act & Assert
    for (const value of invalid) {
      expect(PointFractionSchema.safeParse({ numerator: value, denominator: "1" }).success).toBe(false)
      expect(PointFractionSchema.safeParse({ numerator: "1", denominator: value }).success).toBe(false)
    }
    expect(PointFractionSchema.safeParse({ numerator: "1", denominator: "0" }).success).toBe(false)
    expect(PointFractionSchema.parse({ numerator: "0", denominator: "1" })).toStrictEqual(ZERO_POINTS)
    expect(PointFractionSchema.parse({ numerator: "101", denominator: "27" })).toStrictEqual({ numerator: "101", denominator: "27" })
  })
})
