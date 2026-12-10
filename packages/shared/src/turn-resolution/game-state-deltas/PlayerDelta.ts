import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"

export type PlayerDelta = {
  id: PlayerId
  creditsDelta: CreditsDelta
}
export const PlayerDelta = {
  create: (id: PlayerId): PlayerDelta => ({ id, creditsDelta: CreditsDelta.create(0) }),
}
