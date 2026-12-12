import type { GameId } from "#shared/domain/games/GameId.ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { PlayerDelta } from "#shared/turn-resolution/game-state-deltas/PlayerDelta.ts"

export type GameStateDelta = Readonly<{
  gameId: GameId
  turn: TurnNumber
  constructedBuildings: Array<Omit<Building, "id">>
  players: Map<PlayerId, PlayerDelta>
}>
export const GameStateDelta = {
  create: ({ gameId, turn }: { gameId: GameId; turn: TurnNumber }): GameStateDelta => ({
    gameId,
    turn,
    constructedBuildings: [],
    players: new Map(),
  }),
}
