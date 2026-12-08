import { Assert } from "@guillaume-docquier/tools-ts"
import { array, assert, integer, property, record } from "fast-check"
import { describe, expect, it } from "vitest"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { finalStandings } from "./finalStandings.ts"

describe("final standings", () => {
  it("should meet RANK-0001 When a successful match is ranked, sort players by their full total contribution points and use competition ranking. Equal totals receive the same rank and occupy that many places, and every player tied for first wins.", () => {
    assert(
      property(
        array(
          record({ production: integer({ min: 0, max: 7 }), refining: integer({ min: 0, max: 4 }), units: integer({ min: 0, max: 36 }) }),
          { minLength: 1, maxLength: 16 },
        ),
        (entries) => {
          // Arrange
          const participants = entries.map((score, index) => ({
            playerId: PlayerIdSchema.parse("00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0")),
            units: 12 * (score.production + score.refining) + score.units,
            score: {
              production: score.production,
              refining: score.refining,
              transport: { numerator: String(score.units), denominator: "12" },
            },
          }))
          const scores = new Map(participants.map((p) => [p.playerId, p.score]))
          const expected = participants.toSorted((a, b) => b.units - a.units)
          // Act
          const actual = finalStandings(scores)
          // Assert
          expect(actual.map((p) => p.playerId)).toStrictEqual(expected.map((p) => p.playerId))
          expect(actual.map((p) => p.rank)).toStrictEqual(
            expected.map((p) => 1 + participants.filter((other) => other.units > p.units).length),
          )
          for (const [i, entry] of actual.entries()) {
            const participant = expected[i]
            Assert.isDefined(participant)
            expect(BigInt(entry.total.numerator) * 12n).toBe(BigInt(participant.units) * BigInt(entry.total.denominator))
          }
          expect(finalStandings(new Map([...scores].toReversed()))).toStrictEqual(actual)
          expect(finalStandings(structuredClone(scores))).toStrictEqual(actual)
        },
      ),
      { seed: 26001, numRuns: 300 },
    )
  })

  it("should rank exact totals at different decimal scales and share every occupied tied place", () => {
    // Arrange
    const denominator = 10n ** 80n
    const ids = Array.from({ length: 5 }, (_, index) =>
      PlayerIdSchema.parse("00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0")),
    )
    const [a, b, c, d, e] = ids
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    Assert.isDefined(e)
    const scores = new Map([
      [c, { production: 1, refining: 0, transport: { numerator: String(denominator - 1n), denominator: String(denominator) } }],
      [b, { production: 0, refining: 2, transport: { numerator: "0", denominator: "1" } }],
      [a, { production: 1, refining: 0, transport: { numerator: "3", denominator: "3" } }],
      [e, { production: 0, refining: 0, transport: { numerator: "0", denominator: "1" } }],
      [d, { production: 1, refining: 0, transport: { numerator: String(denominator - 1n), denominator: String(denominator) } }],
    ])
    // Act
    const standings = finalStandings(scores)
    // Assert
    expect(standings.map((s) => [s.playerId, s.rank])).toStrictEqual([
      [a, 1],
      [b, 1],
      [c, 3],
      [d, 3],
      [e, 5],
    ])
    expect(standings[0]?.total).toStrictEqual({ numerator: "2", denominator: "1" })
    expect(standings[2]?.total).toStrictEqual({ numerator: String(2n * denominator - 1n), denominator: String(denominator) })
  })
})
