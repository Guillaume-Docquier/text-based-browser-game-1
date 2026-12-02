import type { Galaxy } from "@api-types"
import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { STARTING_CREDITS } from "shared/domain/games/startingCredits.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import type { PlayGameData } from "./PlayContext.tsx"

export function createPlayGameContextStub({ galaxy = { systems: [] } }: { galaxy?: Galaxy } = {}): PlayGameData {
  const gameId = GameIdSchema.parse(1)
  const player = createPlayerStub()
  return {
    gameDetails: {
      id: gameId,
      configuration: { name: "Story game", nbSeats: 1, turnIntervalSeconds: 3600 },
      createdAt: "2026-01-01T00:00:00Z",
      startedAt: "2026-01-01T00:00:00Z",
      endedAt: null,
      creator: player,
      players: [player],
      status: GameStatus.IN_PROGRESS,
      canJoin: false,
      canLeave: false,
      canStart: false,
      canOpen: true,
    },
    playerView: {
      gameId,
      player: { id: player.id, color: player.color, creditBalance: STARTING_CREDITS, creditBalanceExact: String(STARTING_CREDITS) },
      opponents: {},
      availableCredits: String(STARTING_CREDITS),
      ships: [],
      scores: { [player.id]: { production: 0, refining: 0, transport: { numerator: "0", denominator: "1" } } },
      standings: null,
      ending: null,
      swarm: { progress: 0, target: 12 },
      stockpiles: { colonies: [], sun: { dropOff: [] } },
      mineOutputs: [],
      unloadOrders: [],
      loadOrders: [],
      refineOrders: [],
      releaseOrders: [],
      claimOrders: [],
      shipbuildOrders: [],
      constructionOrders: [],
      buildings: [],
      galaxy,
      turn: 1,
    },
    turnState: {
      turn: 1,
      readinessByPlayerId: { [player.id]: false },
      turnStatus: TurnStatus.COLLECTING_ACTIONS,
      turnEndsAt: "2026-01-01T01:00:00Z",
    },
  }
}
