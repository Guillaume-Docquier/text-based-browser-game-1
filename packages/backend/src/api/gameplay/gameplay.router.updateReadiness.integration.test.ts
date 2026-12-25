import { Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readTurnState, subscribeToTurnState } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { createGameWithNonPlayer } from "./testing/createGameWithNonPlayer.ts"
import { startGame } from "./testing/startGame.ts"
import { UpdateReadinessError, UpdateReadinessErrorResponses } from "./updateReadiness/updateReadiness.error.ts"

// INTENT: This test suite is often failing, but only in the CI. Not sure if it is hanging or just taking longer. If we get timeouts on a 20s budget, this is definitely hanging and there's an issue running on the CI that we should address.
describe("gameplay.router.updateReadiness", { timeout: 20_000 }, () => {
  it("should reject an authenticated player who has not joined the unstarted game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { gameId, nonPlayer } = await createGameWithNonPlayer(server)

    // Act
    const result = nonPlayer.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
  })

  it.each([true, false])("should set the player readiness to %s", async (isReady) => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const creator = await apiServer.createClient({ authenticated: true })
    const player = await apiServer.createClient({ authenticated: true })

    const createdGameId = await startGame(creator, player)
    const initialTurnState = await readTurnState(creator.client, createdGameId)

    // Act
    await creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: !isReady })
    await creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady })

    // Assert
    const turnState = await readTurnState(creator.client, createdGameId)
    expect(turnState).toStrictEqual<typeof turnState>({
      ...initialTurnState,
      readinessByPlayerId: { [creator.account.id]: isReady, [player.account.id]: false },
    })
  })

  it("should close the turn and submit for processing when all players are ready", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const clock = new ControlledClock()
    const { turnProcessor } = await createTurnProcessorStub({ db, clock })
    using apiServer = new ApiServer(await createApiStub({ db, clock }))
    const creator = await apiServer.createClient({ authenticated: true })
    const player = await apiServer.createClient({ authenticated: true })

    const createdGameId = await startGame(creator, player)
    using stream = subscribeToTurnState(creator.client, createdGameId)
    const initialTurnState = await stream.next()

    // Act
    await player.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })
    const turnStateWithOnePlayerReady = await stream.next()

    await creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })
    const turnStateWithAllPlayersReady = await stream.next()
    const processing = await turnProcessor.processNextDueTurn()

    // Assert
    expect(turnStateWithOnePlayerReady).toStrictEqual<typeof initialTurnState>({
      ...initialTurnState,
      readinessByPlayerId: { [creator.account.id]: false, [player.account.id]: true },
    })
    expect(turnStateWithAllPlayersReady).toStrictEqual<typeof initialTurnState>({
      ...initialTurnState,
      turnStatus: TurnStatus.AWAITING_PROCESSING,
      readinessByPlayerId: { [creator.account.id]: true, [player.account.id]: true },
    })
    expect(processing).toBe("processed")
    expect(await readTurnState(creator.client, createdGameId)).toMatchObject({ turn: 2 })
  })

  it("should reject readiness for the wrong turn", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const creator = await apiServer.createClient({ authenticated: true })

    const createdGameId = await startGame(creator)
    const initialTurnState = await readTurnState(creator.client, createdGameId)

    // Act
    const updateReadiness = creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 2, isReady: true })

    // Assert
    await expect(updateReadiness).rejects.toMatchErrorResponse(UpdateReadinessErrorResponses[UpdateReadinessError.TURN_NOT_OPEN])
    const turnState = await readTurnState(creator.client, createdGameId)
    expect(turnState).toStrictEqual<typeof turnState>(initialTurnState)
  })

  it("should reject readiness past the deadline", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const clock = new ControlledClock()
    using apiServer = new ApiServer(await createApiStub({ db, clock }))
    const creator = await apiServer.createClient({ authenticated: true })

    const turnInterval = Time.create(10, UnitOfTime.SECONDS)
    const { createdGameId } = await creator.client.games.create.mutate({
      configuration: createGameConfigurationStub({
        mapGenerationSeed: 1234,
        turnIntervalSeconds: Time.in(turnInterval, UnitOfTime.SECONDS),
      }),
    })

    await creator.client.games.startGame.mutate({ gameId: createdGameId })
    const initialTurnState = await readTurnState(creator.client, createdGameId)

    // Act
    clock.increment({ time: turnInterval })
    const updateReadiness = creator.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })

    // Assert
    await expect(updateReadiness).rejects.toMatchErrorResponse(UpdateReadinessErrorResponses[UpdateReadinessError.TURN_NOT_OPEN])
    const turnState = await readTurnState(creator.client, createdGameId)
    expect(turnState).toStrictEqual<typeof turnState>(initialTurnState)
  })

  it("should reject readiness for players not in the game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const clock = new ControlledClock()
    using apiServer = new ApiServer(await createApiStub({ db, clock }))
    const creator = await apiServer.createClient({ authenticated: true })
    const player = await apiServer.createClient({ authenticated: true })

    const createdGameId = await startGame(creator)
    const initialTurnState = await readTurnState(creator.client, createdGameId)

    // Act
    const updateReadiness = player.client.gameplay.updateReadiness.mutate({ gameId: createdGameId, turn: 1, isReady: true })

    // Assert
    await expect(updateReadiness).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
    const turnState = await readTurnState(creator.client, createdGameId)
    expect(turnState).toStrictEqual<typeof turnState>(initialTurnState)
  })
})
