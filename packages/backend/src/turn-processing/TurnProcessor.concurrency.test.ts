import { Assert, Result, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { sql } from "drizzle-orm"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { playerPlanetObservationsTable, playersTable, turnsTable } from "#lib/db/schema.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { readTurnState } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"

describe("TurnProcessor concurrency", () => {
  it("should keep the previous turn, ships and observations together during a blocked save and after it fails", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const player = await server.createClient({ authenticated: true })
    const gameId = await startGame(player, 50)
    const api = player.client.gameplay
    const before = await api.getPlayerView.query({ gameId })
    const [transport] = before.ships
    const sol = before.galaxy.systems.find(({ star }) => star.state === ObservationState.EXPLORED)
    Assert.isDefined(transport)
    Assert.isDefined(sol)
    await api.submitOrder.mutate({
      gameId,
      turn: 1,
      type: OrderType.MOVE_SHIP,
      shipId: transport.id,
      destination: BodyRef.star({ starId: sol.star.id }),
    })
    await api.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    const { turnProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })
    await using block = await concurrency.blockWrites(playerPlanetObservationsTable)

    // Act & Assert
    const save = turnProcessor.processNextDueTurn()
    const writer = await concurrency.waitForBlockedQuery({
      blockedBy: block.pid,
      command: "insert",
      table: playerPlanetObservationsTable,
      lock: "table",
    })
    expect(await concurrency.waitForCompletion(api.getPlayerView.query({ gameId }))).toStrictEqual(before)
    await db.execute(sql`select pg_cancel_backend(${writer})`)
    expect(await concurrency.waitForCompletion(save)).toBe("failed")
    await block.release()
    expect(await api.getPlayerView.query({ gameId })).toStrictEqual(before)

    expect(await turnsRepository.resetProcessingAttempt({ gameId, turn: TurnNumber.create(1) })).toStrictEqual(
      Result.Success({ reset: true }),
    )
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const after = await api.getPlayerView.query({ gameId })
    expect(after.turn).toBe(2)
    expect(after.ships).toMatchObject([{ id: transport.id, navigation: { type: NavigationStateType.IN_TRANSIT } }])
    expect(after.galaxy.systems.find(({ star }) => star.id === sol.star.id)).toStrictEqual(sol)
    const home = after.galaxy.systems.find(({ planets }) => planets.some((planet) => planet.id === before.buildings[0]?.planetId))
    expect(home?.star).toMatchObject({ state: ObservationState.VISIBLE, observedTurn: 2 })
  })

  it("should process a later due turn while another worker claims the earlier turn", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const player = await server.createClient({ authenticated: true })
    const earlierGameId = await startGame(player, 50)
    const laterGameId = await startGame(player, 100)
    const { turnProcessor: firstProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })
    const { turnProcessor: secondProcessor } = await createTurnProcessorStub({ db, clock })

    clock.increment({ time: Time.create(100, UnitOfTime.SECONDS) })
    await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })

    await using claimBlock = await concurrency.blockRowWrites(
      turnsTable,
      sql`${turnsTable.gameId} = ${earlierGameId} AND ${turnsTable.turn} = 1`,
    )

    // Act & Assert
    const firstOutcome = Result.tryCatch(firstProcessor.processNextDueTurn())
    await concurrency.waitForBlockedQuery({ blockedBy: claimBlock.pid, command: "update", table: turnsTable, lock: "row" })

    expect(await concurrency.waitForCompletion(secondProcessor.processNextDueTurn())).toBe("processed")
    expect(await readTurnState(player.client, laterGameId)).toMatchObject({
      turn: 2,
      turnStatus: TurnStatus.COLLECTING_ACTIONS,
    })

    await claimBlock.release()
    expect(await firstOutcome).toStrictEqual(Result.Success("processed"))
    expect(await readTurnState(player.client, earlierGameId)).toMatchObject({
      turn: 2,
      turnStatus: TurnStatus.COLLECTING_ACTIONS,
    })
  })

  it("should return idle while another worker claims the only due turn", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const player = await server.createClient({ authenticated: true })
    const gameId = await startGame(player, 50)
    const { turnProcessor: firstProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })
    const { turnProcessor: secondProcessor } = await createTurnProcessorStub({ db, clock })

    clock.increment({ time: Time.create(50, UnitOfTime.SECONDS) })
    await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
    await using claimBlock = await concurrency.blockWrites(turnsTable)

    // Act & Assert
    const firstOutcome = Result.tryCatch(firstProcessor.processNextDueTurn())
    await concurrency.waitForBlockedQuery({ blockedBy: claimBlock.pid, command: "update", table: turnsTable, lock: "table" })

    expect(await concurrency.waitForCompletion(secondProcessor.processNextDueTurn())).toBe("idle")

    await claimBlock.release()
    expect(await firstOutcome).toStrictEqual(Result.Success("processed"))
    expect(await readTurnState(player.client, gameId)).toMatchObject({
      turn: 2,
      turnStatus: TurnStatus.COLLECTING_ACTIONS,
    })
  })

  it("should return idle while another worker saves the only due turn", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const player = await server.createClient({ authenticated: true })
    const gameId = await startGame(player, 50)
    const { turnProcessor: firstProcessor, turnsRepository } = await createTurnProcessorStub({ db, clock })
    const { turnProcessor: secondProcessor } = await createTurnProcessorStub({ db, clock })

    clock.increment({ time: Time.create(50, UnitOfTime.SECONDS) })
    await turnsRepository.moveDueTurnsToAwaitingProcessing({ since: clock.now() })
    await using saveBlock = await concurrency.blockWrites(playersTable)

    // Act & Assert
    const firstOutcome = Result.tryCatch(firstProcessor.processNextDueTurn())
    await concurrency.waitForBlockedQuery({ blockedBy: saveBlock.pid, command: "update", table: playersTable, lock: "table" })
    expect(await readTurnState(player.client, gameId)).toMatchObject({
      turn: 1,
      turnStatus: TurnStatus.PROCESSING,
    })
    expect(await concurrency.waitForCompletion(secondProcessor.processNextDueTurn())).toBe("idle")

    await saveBlock.release()
    expect(await firstOutcome).toStrictEqual(Result.Success("processed"))
    expect(await readTurnState(player.client, gameId)).toMatchObject({
      turn: 2,
      turnStatus: TurnStatus.COLLECTING_ACTIONS,
    })
  })
})

async function startGame(creator: AuthenticatedApiClient, turnIntervalSeconds: number): Promise<GameId> {
  const { createdGameId: gameId } = await creator.client.games.create.mutate({
    configuration: createGameConfigurationStub({ turnIntervalSeconds, mapGenerationSeed: 1234 }),
  })
  await creator.client.games.startGame.mutate({ gameId })
  return gameId
}
