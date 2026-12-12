import type { GameId } from "#shared/domain/games/GameId.ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { PlayerDelta } from "#shared/turn-resolution/game-state-deltas/PlayerDelta.ts"

export type GameStateDelta = Readonly<{
  gameId: GameId
  turn: TurnNumber
  players: Map<PlayerId, PlayerDelta>
  constructedBuildings: Building[]
}>
export const GameStateDelta = {
  create: ({ gameId, turn }: { gameId: GameId; turn: TurnNumber }): GameStateDelta => ({
    gameId,
    turn,
    players: new Map(),
    constructedBuildings: [],
  }),
}
