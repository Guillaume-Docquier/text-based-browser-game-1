import type { Player } from "#shared/domain/players/Player.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { EntityDelta } from "./EntityDelta.ts"

export type PlayerDelta = EntityDelta<Player, "credits">

export const PlayerDelta = {
  create: (id: PlayerId): PlayerDelta => ({ id }),
}
