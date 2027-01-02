import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { expect } from "vitest"
import type { Database } from "#lib/db/createDb.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"

export async function startGame(
  player: AuthenticatedApiClient,
  opponent?: AuthenticatedApiClient,
  mapGenerationSeed = 1234,
): Promise<GameId> {
  const { createdGameId: gameId } = await player.client.games.create.mutate({
    configuration: createGameConfigurationStub({ mapGenerationSeed }),
  })
  await opponent?.client.games.join.mutate({ gameId })
  await player.client.games.startGame.mutate({ gameId })
  return gameId
}

export async function startGameWithTurnProcessor(
  db: Database,
  mapGenerationSeed: number,
  player: AuthenticatedApiClient,
  opponent?: AuthenticatedApiClient,
): Promise<{ gameId: GameId; advanceToTurn: (nextTurn: number) => Promise<void> }> {
  const gameId = await startGame(player, opponent, mapGenerationSeed)
  const { turnProcessor } = await createTurnProcessorStub({ db })

  let turn = 1
  async function advanceToTurn(nextTurn: number): Promise<void> {
    while (turn < nextTurn) {
      await player.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
      await opponent?.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      turn++
    }
  }

  return { gameId, advanceToTurn }
}
