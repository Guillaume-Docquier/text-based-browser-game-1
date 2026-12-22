import { Assert, Logger } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { and, eq, sql } from "drizzle-orm"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { PlanetNameSchema } from "shared/domain/world/planets/PlanetName.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { planetsTable, starsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { TurnsRepository } from "#turn-processing/turns.repository.ts"

describe("Player View fog of war across reloads", () => {
  it("should keep a consistent turn across a commit and hide concurrent renames until the next observation", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { client } = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await client.games.startGame.mutate({ gameId })
    const api = client.gameplay
    const before = await api.getPlayerView.query({ gameId })
    const [ship] = before.ships
    const sol = before.galaxy.systems.find(({ star }) => star.state === ObservationState.EXPLORED)
    Assert.isDefined(ship)
    Assert.isDefined(sol)
    const [planet] = sol.planets
    Assert.isDefined(planet)
    const destination = BodyRef.star({ starId: sol.star.id })
    await api.submitOrder.mutate({ gameId, turn: 1, type: OrderType.MOVE_SHIP, shipId: ship.id, destination })
    await api.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

    // Act & Assert
    const { reload } = await db.transaction(async (tx) => {
      const turnsRepository = new TurnsRepository({ db: tx, logger: Logger.get() })
      const { turnProcessor } = await createTurnProcessorStub({ db, turnsRepository })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      await tx.execute(sql`LOCK TABLE ${starsTable} IN ACCESS EXCLUSIVE MODE`)
      await tx
        .update(starsTable)
        .set({ name: "Vega" })
        .where(and(eq(starsTable.gameId, gameId), eq(starsTable.id, sol.star.id)))
      await tx
        .update(planetsTable)
        .set({ name: typedParse(PlanetNameSchema, "Vega I") })
        .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, planet.id)))

      const [writer] = (await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`)).rows
      Assert.isDefined(writer)
      const request = api.getPlayerView.query({ gameId })
      await concurrency.waitForBlockedQuery({ blockedBy: writer.pid, command: "select", table: starsTable, lock: "table" })
      return { reload: request }
    })

    expect(await reload).toStrictEqual(before)
    const after = await api.getPlayerView.query({ gameId })
    expect(after.turn).toBe(2)
    expect(after.ships).toMatchObject([{ id: ship.id, navigation: { destination, turnsTraveled: 1 } }])
    expect(after.galaxy.systems.find(({ star }) => star.id === sol.star.id)).toStrictEqual(sol)

    const { turnProcessor } = await createTurnProcessorStub({ db })
    for (let turn = 2; turn <= 6; turn++) {
      await api.updateReadiness.mutate({ gameId, turn, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    }
    const approaching = await api.getPlayerView.query({ gameId })
    const observed = approaching.galaxy.systems.find(({ star }) => star.id === sol.star.id)
    expect(observed?.star).toStrictEqual({ ...sol.star, name: "Vega", state: ObservationState.VISIBLE, observedTurn: 7 })
    expect(observed?.planets.find(({ id }) => id === planet.id)).toStrictEqual({
      ...planet,
      name: "Vega I",
      state: ObservationState.VISIBLE,
      observedTurn: 7,
    })
    expect(approaching.ships).toMatchObject([{ id: ship.id, navigation: { destination, turnsTraveled: 6 } }])
  })
})
