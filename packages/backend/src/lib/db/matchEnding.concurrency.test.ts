import { readFile } from "node:fs/promises"
import { Assert } from "@guillaume-docquier/tools-ts"
import { eq } from "drizzle-orm"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { describe, expect, it } from "vitest"
import { gamesTable, turnsTable } from "#lib/db/schema.ts"
import { ConcurrencyTestApiServer } from "#testing/ConcurrencyTestApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { readTurnState } from "#testing/readTurnState.ts"

describe("historical match endings", () => {
  it("should meet DB-0004 When a previously running match is upgraded with enough recorded evidence to determine its ending, use the first settled turn through 100 that reached its target, or turn 100 if it settled below target. Include every recorded delivery through the ending turn in the final progress and scores. Keep later historical records inspectable and exclude their deliveries from that result.", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    await using server = await ConcurrencyTestApiServer.create(postgres)
    const participant = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await participant.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await participant.client.games.startGame.mutate({ gameId })
    const read = participant.client.gameplay.getPlayerView.query
    const initial = await read({ gameId })
    const home = initial.galaxy.systems.flatMap((s) => s.planets).find((p) => p.ownerPlayerId === initial.player.id)
    Assert.isDefined(home)
    const pool = postgres.db.$client
    await pool.query("UPDATE turns SET status='COMPLETED' WHERE game_id=$1", [gameId])
    await pool.query(
      `INSERT INTO turns (game_id,turn,status,started_at,ends_at,rng_generator_state)
      SELECT $1,n,'COMPLETED',now(),now(),1 FROM generate_series(2,4) n`,
      [gameId],
    )
    await pool.query(
      `INSERT INTO items (game_id,id,type,producer_player_id,produced_turn,origin_planet_id,origin_site,star_id,pile,delivered_turn,delivering_player_id)
      SELECT $1,'recorded-'||n,'METAL',$2,1,$3,2,'sun','DROP_OFF',CASE WHEN n<=10 THEN 2 WHEN n<=13 THEN 3 ELSE 4 END,$2
      FROM generate_series(1,14) n`,
      [gameId, initial.player.id, home.id],
    )
    const backfill = await readFile(new URL("../../../migrations/0009_backfill-match-ending.sql", import.meta.url), "utf8")
    await using lock = await postgres.concurrency.blockRowWrites(gamesTable, eq(gamesTable.id, gameId))
    // Act
    const migration = pool.query(backfill)
    await postgres.concurrency.waitForBlockedQuery({ blockedBy: lock.pid, command: "update", table: gamesTable, lock: "row" })
    const before = await postgres.concurrency.waitForCompletion(read({ gameId }))
    await lock.release()
    const migrated = await migration
    const after = await read({ gameId })
    const replay = await pool.query(backfill)
    // Assert
    expect(before).toMatchObject({ turn: 4, ending: null, swarm: { progress: 14, target: 12 } })
    expect(migrated.rowCount).toBe(1)
    expect(after).toMatchObject({ turn: 3, ending: { outcome: "SUCCESS", turn: 3 }, swarm: { progress: 13, target: 12 } })
    expect(after.standings).toStrictEqual([{ playerId: initial.player.id, rank: 1, total: { numerator: "26", denominator: "1" } }])
    expect(after.scores[initial.player.id]).toStrictEqual({ production: 13, refining: 0, transport: { numerator: "13", denominator: "1" } })
    expect(after.stockpiles.sun.dropOff).toHaveLength(14)
    expect(after.stockpiles.sun.dropOff.find((i) => i.id === "recorded-14")?.delivery?.turn).toBe(4)
    expect(replay.rowCount).toBe(0)
  })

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
