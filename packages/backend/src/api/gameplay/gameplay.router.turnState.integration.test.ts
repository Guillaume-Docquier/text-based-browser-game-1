import { Datetime, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import type { NotificationHandlers, NotificationListener } from "#lib/db/PostgresNotificationListener.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readTurnState, subscribeToTurnState } from "#testing/subscribeToTrpc.ts"
import { createGameWithNonPlayer } from "./testing/createGameWithNonPlayer.ts"
import { startGame } from "./testing/startGame.ts"
import { GetTurnStateError, GetTurnStateErrorResponses } from "./turnState/getTurnState.error.ts"

describe("gameplay.router.turnState", () => {
  it("should reject an authenticated player who has not joined the unstarted game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { gameId, nonPlayer } = await createGameWithNonPlayer(server)

    // Act
    const result = readTurnState(nonPlayer.client, gameId)

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
  })

  it("should report a missing Turn for a member of an unstarted game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const { createdGameId } = await player.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })

    // Act
    const turnState = readTurnState(player.client, createdGameId)

    // Assert
    await expect(turnState).rejects.toMatchErrorResponse(GetTurnStateErrorResponses[GetTurnStateError.TURN_NOT_FOUND])
  })

  it("should send the initial turn state when a player subscribes after game start", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const clock = new ControlledClock()
    using apiServer = new ApiServer(await createApiStub({ db, clock }))
    const player = await apiServer.createClient({ authenticated: true })

    const gameConfiguration = createGameConfigurationStub({ mapGenerationSeed: 1234 })
    const { createdGameId } = await player.client.games.create.mutate({ configuration: gameConfiguration })

    await player.client.games.startGame.mutate({ gameId: createdGameId })

    // Act
    const turnState = await readTurnState(player.client, createdGameId)

    // Assert
    expect(turnState).toStrictEqual<typeof turnState>({
      turn: TurnNumber.create(1),
      readinessByPlayerId: { [player.account.id]: false },
      turnStatus: TurnStatus.COLLECTING_ACTIONS,
      turnEndsAt: Datetime.increment({
        date: clock.now(),
        time: Time.create(gameConfiguration.turnIntervalSeconds, UnitOfTime.SECONDS),
      }).toISOString(),
    })
  })

  it("should refresh subscribers after notifications resume with a change missed during the gap", async () => {
    // Arrange
    const registeredNotificationHandlers = Promise.withResolvers<NotificationHandlers>()
    const notificationListener: NotificationListener = {
      listen: (_channel, handlers) => {
        registeredNotificationHandlers.resolve(handlers)
      },
    }

    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db, notificationListener }))
    const alice = await apiServer.createClient({ authenticated: true })
    const bob = await apiServer.createClient({ authenticated: true })

    const createdGameId = await startGame(alice, bob)

    const notificationHandlers = await registeredNotificationHandlers.promise
    using aliceStream = subscribeToTurnState(alice.client, createdGameId)
    using bobStream = subscribeToTurnState(bob.client, createdGameId)
    notificationHandlers.onReady()
    const [aliceInitialTurnState, bobInitialTurnState] = await Promise.all([aliceStream.next(), bobStream.next()])

    // Act
    await alice.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })
    notificationHandlers.onReady()

    // Assert
    const expectedTurnState = {
      ...aliceInitialTurnState,
      readinessByPlayerId: { [alice.account.id]: true, [bob.account.id]: false },
    }
    expect(bobInitialTurnState).toStrictEqual<typeof aliceInitialTurnState>(aliceInitialTurnState)
    await expect.poll(aliceStream.next).toStrictEqual<typeof aliceInitialTurnState>(expectedTurnState)
    await expect.poll(bobStream.next).toStrictEqual<typeof aliceInitialTurnState>(expectedTurnState)
  })
})
