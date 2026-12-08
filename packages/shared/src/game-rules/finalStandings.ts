import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { addPoints, type PointFraction } from "./transportPoints.ts"

type Contribution = { production: number; transport: PointFraction; refining: number }
export type Standing = { playerId: PlayerId; rank: number; total: PointFraction }

function comparePoints(left: PointFraction, right: PointFraction): number {
  const difference = BigInt(left.numerator) * BigInt(right.denominator) - BigInt(right.numerator) * BigInt(left.denominator)
  return difference < 0n ? -1 : difference > 0n ? 1 : 0
}

export function finalStandings(scores: ReadonlyMap<PlayerId, Contribution>): Standing[] {
  const sorted = Array.from(scores, ([playerId, score]) => ({
    playerId,
    total: addPoints(score.transport, { numerator: (BigInt(score.production) + BigInt(score.refining)).toString(), denominator: "1" }),
  })).sort((a, b) => {
    const byTotal = comparePoints(b.total, a.total)
    return byTotal === 0 ? a.playerId.localeCompare(b.playerId) : byTotal
  })
  let rank = 0
  return sorted.map((entry, index) => {
    const previous = sorted[index - 1]
    if (previous === undefined || comparePoints(previous.total, entry.total) !== 0) {
      rank = index + 1
    }
    return { ...entry, rank }
  })
}
