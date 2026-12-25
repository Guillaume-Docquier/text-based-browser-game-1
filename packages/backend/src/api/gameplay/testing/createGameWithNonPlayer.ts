import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import type { ApiServer } from "#testing/ApiServer.ts"

export async function createGameWithNonPlayer(server: ApiServer): Promise<{ gameId: GameId; nonPlayer: AuthenticatedApiClient }> {
  const creator = await server.createClient({ authenticated: true })
  const nonPlayer = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await creator.client.games.create.mutate({
    configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
  })
  return { gameId, nonPlayer }
}
