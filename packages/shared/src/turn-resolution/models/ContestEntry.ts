import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import type { ContestId } from "#shared/turn-resolution/ids/ContestId.ts"

export type ContestEntry = {
  contestId: ContestId
  winningEffects: Effect[]
}
