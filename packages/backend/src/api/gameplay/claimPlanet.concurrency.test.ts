import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { claimOrdersTable, moveOrdersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { ClaimPlanetErrorResponses } from "./claimPlanet.error.ts"
import { MoveShipErrorResponses } from "./moveShip.error.ts"

describe("exclusive colony ship actions", () => {
  it.each(["claim before move", "move before claim", "two own ships claim the same planet"] as const)(
    "should serialize %s",
    async (schedule) => {
      // Arrange
      await using postgres = await createConcurrencyTestDb()
      const { db, concurrency } = postgres
      using server = new ApiServer(await createApiStub({ db }))
      const alice = await server.createClient({ authenticated: true })
      const { createdGameId: gameId } = await alice.client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })
      await alice.client.games.startGame.mutate({ gameId })
      const view = await alice.client.gameplay.getPlayerView.query({ gameId })
      const target = view.galaxy.systems.flatMap((s) => s.planets).find((p) => p.coordinates === "45:88:05")
      Assert.isDefined(target)
      const { turnProcessor } = await createTurnProcessorStub({ db })
      const yard = view.buildings.find((b) => b.type === "SHIPYARD")
      Assert.isDefined(yard)
      const destination = { kind: "planet" as const, id: target.id }
      const build = { gameId, action: "submit" as const, yardId: yard.id, type: "COLONY_SHIP" as const }
      await alice.client.gameplay.shipbuild.mutate({ ...build, turn: 1 })
      await advanceTestTurn(gameId, 1, [alice], turnProcessor)
      const read = async (): Promise<typeof view> => await alice.client.gameplay.getPlayerView.query({ gameId })
      const firstShip = (await read()).ships.find((ship) => ship.type === "COLONY_SHIP")
      Assert.isDefined(firstShip)
      const first = firstShip.id
      await alice.client.gameplay.shipbuild.mutate({ ...build, turn: 2 })
      await alice.client.gameplay.moveShip.mutate({ gameId, action: "submit", shipId: first, turn: 2, destination })
      await advanceTestTurn(gameId, 2, [alice], turnProcessor)
      const secondShip = (await read()).ships.filter((ship) => ship.type === "COLONY_SHIP").find((ship) => ship.id !== first)
      Assert.isDefined(secondShip)
      const second = secondShip.id
      await alice.client.gameplay.moveShip.mutate({ gameId, action: "submit", shipId: second, turn: 3, destination })
      await advanceTestTurn(gameId, 3, [alice], turnProcessor)
      const claim = async (shipId: typeof first): Promise<void> =>
        await alice.client.gameplay.claimPlanet.mutate({ gameId, turn: 4, shipId, planetId: target.id, action: "submit" })
      const move = async (): Promise<void> =>
        await alice.client.gameplay.moveShip.mutate({
          gameId,
          turn: 4,
          action: "submit",
          shipId: first,
          destination: { kind: "star", id: SUN_ID },
        })
      const schedules = {
        "claim before move": {
          table: claimOrdersTable,
          first: async (): Promise<void> => {
            await claim(first)
          },
          second: move,
          error: MoveShipErrorResponses.SHIP_UNAVAILABLE,
          claims: 1,
        },
        "move before claim": {
          table: moveOrdersTable,
          first: move,
          second: async (): Promise<void> => {
            await claim(first)
          },
          error: ClaimPlanetErrorResponses.CLAIM_UNAVAILABLE,
          claims: 0,
        },
        "two own ships claim the same planet": {
          table: claimOrdersTable,
          first: async (): Promise<void> => {
            await claim(first)
          },
          second: async (): Promise<void> => {
            await claim(second)
          },
          error: ClaimPlanetErrorResponses.CLAIM_UNAVAILABLE,
          claims: 1,
        },
      }
      const race = schedules[schedule]
      // Act
      await using blocker = await concurrency.blockWrites(race.table)
      const winner = Result.tryCatch(race.first())
      const writer = await concurrency.waitForBlockedQuery({ blockedBy: blocker.pid, command: "insert", table: race.table, lock: "table" })
      const loser = race.second().then(
        () => null,
        (error: unknown) => error,
      )
      await concurrency.waitForBlockedQuery({ blockedBy: writer, command: "select", table: turnsTable, lock: "row" })
      await blocker.release()
      // Assert
      expect(Result.isSuccess(await winner)).toBe(true)
      expect(await loser).toMatchObject({ message: race.error.message, data: { code: race.error.code } })
      const settled = await alice.client.gameplay.getPlayerView.query({ gameId })
      expect(settled.claimOrders).toHaveLength(race.claims)
      expect(settled.ships.filter((s) => s.order !== null)).toHaveLength(1 - race.claims)
    },
  )
})
