import { Assert, Range, type Rng } from "@guillaume-docquier/tools-ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import type { ContestEntry } from "#shared/turn-resolution/models/ContestEntry.ts"

export function resolveContests(entries: readonly ContestEntry[], rng: Rng): Effect[] {
  const contests = Map.groupBy(entries, (entry) => entry.contestId)
  const effects: Effect[] = []
  for (const group of contests.values()) {
    const index = group.length === 1 ? 0 : rng.int(Range.integer({ min: 0, max: group.length - 1 }))
    const winner = group[index]
    Assert.isDefined(winner)
    effects.push(...winner.winningEffects)
  }
  return effects
}
