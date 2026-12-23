import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"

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
