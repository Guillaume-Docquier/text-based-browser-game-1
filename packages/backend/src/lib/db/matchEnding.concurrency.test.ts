import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { describe, expect, it } from "vitest"
import { turnsTable } from "#lib/db/schema.ts"
import { ConcurrencyTestApiServer } from "#testing/ConcurrencyTestApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { readTurnState } from "#testing/readTurnState.ts"

describe("historical match endings", () => {
  it("should meet PVR-0027 When a participant opens an already-ended historical game with saved match data and no turn row, show a read-only terminal view with its known facts and mark its turn and original outcome unavailable.", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    await using server = await ConcurrencyTestApiServer.create(postgres)
    const participant = await server.createClient({ authenticated: true })
    const outsider = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await participant.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await participant.client.games.startGame.mutate({ gameId })
    const pool = postgres.db.$client
    await pool.query("UPDATE games SET status='ENDED',ended_at=now() WHERE id=$1", [gameId])
    await pool.query("DELETE FROM turns WHERE game_id=$1", [gameId])
    await using _lock = await postgres.concurrency.blockWrites(turnsTable)
    // Act
    const view = await postgres.concurrency.waitForCompletion(participant.client.gameplay.getPlayerView.query({ gameId }))
    const state = await postgres.concurrency.waitForCompletion(readTurnState(participant.client, gameId))
    // Assert
    expect(view).toMatchObject({ standings: null, turn: null, ending: { outcome: null, turn: null }, swarm: { progress: 0, target: 12 } })
    expect(view.galaxy.systems.some((s) => s.star.id === "sun")).toBe(true)
    expect(view.ships).toHaveLength(1)
    expect(state).toMatchObject({ turn: null, turnEndsAt: null, turnStatus: "COMPLETED" })
    await expect(outsider.client.gameplay.getPlayerView.query({ gameId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
    await expect(participant.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })).rejects.toMatchObject({
      data: { code: "CONFLICT" },
    })
    expect((await pool.query("SELECT turn FROM turns WHERE game_id=$1", [gameId])).rowCount).toBe(0)
  })
})
