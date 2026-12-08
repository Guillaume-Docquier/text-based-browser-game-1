import { assert, array, integer, property, tuple } from "fast-check"
import { describe, it, expect } from "vitest"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { ItemIdSchema, type Metal, type Item } from "#shared/domain/world/Item.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { productionPoints } from "./productionPoints.ts"

function participant(seat: number): PlayerId {
  return createPlayerStub({ id: "00000000-0000-4000-8000-00000000000" + seat }).id
}
const players = [1, 2, 3, 4].map(participant)
const player = integer({ min: 1, max: 4 }).map(participant)
const originPlanetId = PlanetIdSchema.parse("colony")

function metal(id: string, producerPlayerId: PlayerId): Metal {
  return {
    id: ItemIdSchema.parse(id),
    type: "METAL",
    mass: 1,
    producedTurn: 1,
    originSite: 2,
    originPlanetId,
    producerPlayerId,
    haulHistory: [],
  }
}

function alloy(id: string, makers: readonly PlayerId[], refiner: PlayerId): Item {
  return {
    id: ItemIdSchema.parse(id),
    type: "ALLOY",
    mass: 1,
    producedTurn: 2,
    originSite: 3,
    originPlanetId,
    refinerPlayerId: refiner,
    components: makers.map((maker, index) => metal(id + "-source-" + index, maker)),
    haulHistory: [],
  }
}

function expectedPoints(producers: readonly PlayerId[]): Map<PlayerId, number> {
  const counts = players.map((id) => [id, producers.filter((producer) => producer === id).length] as const)
  return new Map(counts.filter(([, count]) => count > 0))
}

describe("production contribution points", () => {
  it("should meet PROD-0001 When one metal is delivered to the Sun, award one production contribution point to that individual metal’s recorded producer, regardless of who delivered it.", () => {
    assert(
      property(
        array(tuple(player, player), { minLength: 1, maxLength: 45 }),
        array(player, { maxLength: 16 }),
        (shipments, legacyMakers) => {
          // Arrange
          const delivered = shipments.map(([producer, hauler], i) => ({
            ...metal("metal-" + i, producer),
            delivery: { turn: 3, playerId: hauler },
          }))
          const legacy = legacyMakers.map((maker, i) => metal("legacy-" + i, maker))
          const inventory = [...delivered, ...legacy]
          const expected = expectedPoints(shipments.map(([producer]) => producer))
          // Act
          const points = productionPoints(inventory)
          // Assert
          expect(points).toStrictEqual(expected)
          expect(productionPoints(structuredClone(inventory.toReversed()))).toStrictEqual(expected)
          expect(productionPoints(legacy).size).toBe(0)
        },
      ),
    )
  })

  it("should meet PROD-0002 When an alloy reaches the Sun, award one production contribution point for each of its four recorded source metals to that source’s producer. Each source contributes exactly once.", () => {
    const makers = tuple(player, player, player, player)
    assert(
      property(
        array(tuple(makers, player, player), { minLength: 1, maxLength: 24 }),
        array(tuple(makers, player), { maxLength: 8 }),
        (shipments, oldAlloys) => {
          // Arrange
          const delivered = shipments.map(([sources, refiner, hauler], i) => ({
            ...alloy("alloy-" + i, sources, refiner),
            delivery: { turn: 4, playerId: hauler },
          }))
          const legacy = oldAlloys.map(([sources, refiner], i) => alloy("legacy-" + i, sources, refiner))
          const inventory = [...delivered, ...legacy]
          const expected = expectedPoints(shipments.flatMap(([sources]) => sources))
          // Act
          const points = productionPoints(inventory)
          // Assert
          expect(points).toStrictEqual(expected)
          expect(productionPoints(structuredClone(inventory.toReversed()))).toStrictEqual(expected)
          expect(productionPoints(legacy).size).toBe(0)
        },
      ),
      { examples: [[[[[participant(1), participant(2), participant(1), participant(2)], participant(3), participant(4)]], []]] },
    )
  })
})
