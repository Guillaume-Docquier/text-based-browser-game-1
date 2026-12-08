import { array, assert, constantFrom, property, tuple } from "fast-check"
import { describe, it, expect } from "vitest"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { ItemIdSchema, type Item, type Metal } from "#shared/domain/world/Item.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { refiningPoints } from "./refiningPoints.ts"
const alice = createPlayerStub().id
const bob = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002" }).id
const cam = createPlayerStub({ id: "00000000-0000-4000-8000-000000000003" }).id
const players = [alice, bob, cam]
const person = constantFrom(alice, bob, cam)
const originPlanetId = PlanetIdSchema.parse("colony")
function metal(id: string, producerPlayerId: PlayerId): Metal {
  return {
    id: ItemIdSchema.parse(id),
    type: "METAL",
    originPlanetId,
    producerPlayerId,
    producedTurn: 1,
    originSite: 1,
    mass: 1,
    haulHistory: [],
  }
}
function alloy(id: string, producer: PlayerId, refinerPlayerId: PlayerId): Item {
  return {
    id: ItemIdSchema.parse(id),
    type: "ALLOY",
    originPlanetId,
    refinerPlayerId,
    producedTurn: 3,
    originSite: 2,
    mass: 1,
    haulHistory: [],
    components: [1, 2, 3, 4].map((n) => metal(id + "-" + n, producer)),
  }
}

describe("refining contribution points", () => {
  it("should meet RFPT-0001 When an alloy enters the Sun’s stockpile, award exactly two refining contribution points to its recorded refinery owner, even if another player delivers it.", () => {
    assert(
      property(array(tuple(person, person, person), { minLength: 1, maxLength: 42 }), (shipments) => {
        // Arrange
        const items = shipments.map(([producer, refiner, carrier], i) => ({
          ...alloy("alloy-" + i, producer, refiner),
          delivery: { turn: 100, playerId: carrier },
        }))
        const counts = players.map((id) => [id, shipments.filter(([, refiner]) => refiner === id).length * 2] as const)
        const expected = new Map(counts.filter(([, score]) => score > 0))
        // Act
        const points = refiningPoints(items)
        // Assert
        expect(points).toStrictEqual(expected)
        expect(refiningPoints(structuredClone(items.toReversed()))).toStrictEqual(expected)
      }),
      {
        examples: [
          [
            [
              [alice, bob, cam],
              [cam, bob, alice],
              [bob, cam, alice],
            ],
          ],
        ],
      },
    )
  })

  it("should meet RFPT-0002 When refining creates an alloy, when it is handed off away from the Sun, or when a raw metal reaches the Sun, award no refining points.", () => {
    assert(
      property(array(tuple(person, person, person), { minLength: 1, maxLength: 32 }), (shipments) => {
        // Arrange
        const raw = shipments.map(([producer, , carrier], i) => ({
          ...metal("raw-" + i, producer),
          delivery: { turn: 7, playerId: carrier },
        }))
        const staged = shipments.map(([producer, refiner, hauler], i) => ({
          ...alloy("staged-" + i, producer, refiner),
          haulHistory: [{ turn: 4, playerId: hauler, distance: 3 }],
        }))
        const uncredited = [...raw, ...staged]
        const delivery = { ...alloy("real", alice, bob), delivery: { turn: 8, playerId: cam } }
        // Act
        const points = refiningPoints(uncredited)
        // Assert
        expect(points.size).toBe(0)
        expect(refiningPoints([...uncredited, delivery])).toStrictEqual(new Map([[bob, 2]]))
      }),
    )
  })
})
