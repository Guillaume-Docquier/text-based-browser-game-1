import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"

export type PlayerDelta = {
  id: PlayerId
  credits?: Credits
}
export const PlayerDelta = {
  create: (id: PlayerId): PlayerDelta => ({ id }),
}
