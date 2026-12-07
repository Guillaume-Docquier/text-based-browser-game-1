import { Assert, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { sql } from "drizzle-orm"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { SetMineOutputErrorResponses } from "./setMineOutput.error.ts"

describe("mine settings at the planning cutoff", () => {
  it("should retain the saved destination when a waiting change acquires the turn lock at the deadline", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db, clock })
    const owner = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await owner.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234, turnIntervalSeconds: 60 }),
    })
    await owner.client.games.startGame.mutate({ gameId })
    const read = owner.client.gameplay.getPlayerView.query
    const initial = await read({ gameId })
    const home = initial.galaxy.systems.flatMap((s) => s.planets).find((p) => p.ownerPlayerId === initial.player.id)
    Assert.isDefined(home)
    await owner.client.gameplay.construction.mutate({ gameId, turn: 1, action: "submit", planetId: home.id, site: 3, type: "MINE" })
    await advanceTestTurn(gameId, 1, [owner], worker)
    const [mine] = (await read({ gameId })).mineOutputs
    Assert.isDefined(mine)
    // Act
    await using block = await concurrency.blockRowWrites(turnsTable, sql`${turnsTable.gameId} = ${gameId} AND ${turnsTable.turn} = 2`)
    const waiting = owner.client.gameplay.setMineOutput.mutate({ gameId, turn: 2, mineId: mine.mineId, output: "public" }).then(
      () => null,
      (error: unknown) => error,
    )
    await concurrency.waitForBlockedQuery({ blockedBy: block.pid, command: "select", table: turnsTable, lock: "row" })
    clock.increment({ time: Time.create(60, UnitOfTime.SECONDS) })
    await block.release()
    // Assert
    expect(await waiting).toMatchObject({ message: SetMineOutputErrorResponses.TURN_NOT_OPEN.message, data: { code: "CONFLICT" } })
    expect((await read({ gameId })).mineOutputs).toStrictEqual([{ mineId: mine.mineId, output: "owner" }])
  })
})
