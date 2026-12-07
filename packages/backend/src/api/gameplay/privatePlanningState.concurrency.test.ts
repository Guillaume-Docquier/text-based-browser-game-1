import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { describe, expect, it, vi } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ordersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { interceptNotifications } from "#testing/interceptNotifications.ts"
import { subscribeToPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"

describe("concurrent private plans", () => {
  it("should deliver the committed instruction when it changes during subscription startup", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    const delivered = Promise.withResolvers<undefined>()
    const services = await createApiStub({
      db,
      notificationListener: interceptNotifications(db.notificationListener, "private_planning_changed", (channel, handlers) => {
        db.notificationListener.listen(channel, {
          ...handlers,
          onPayload(payload) {
            handlers.onPayload(payload)
            delivered.resolve(undefined)
          },
        })
      }),
    })
    using server = new ApiServer(services)
    const { player, target, payload } = await startPlanning(server)
    using first = subscribeToPrivatePlanningState(player.client, target)
    const initial = await first.next()
    const olderRead = Promise.withResolvers<undefined>()
    const repository = services.gameplayRepository
    const read = repository.getPrivatePlanningState.bind(repository)
    using _read = vi.spyOn(repository, "getPrivatePlanningState").mockImplementationOnce(async (scope) => {
      const beforeChange = await read(scope)
      olderRead.resolve(undefined)
      await delivered.promise
      return beforeChange
    })

    // Act
    using second = subscribeToPrivatePlanningState(player.client, target)
    await concurrency.waitForCompletion(olderRead.promise)
    const order = await player.client.gameplay.submitOrder.mutate({ ...target, payload })

    // Assert
    const expected = { ...initial, orders: [order] }
    expect(await second.next()).toStrictEqual(expected)
    expect(await first.next()).toStrictEqual(expected)
  })

  it("should serialize incompatible HTTP submissions and reconciles both tabs with one accepted instruction", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { player, target, payload } = await startPlanning(server)
    using first = subscribeToPrivatePlanningState(player.client, target)
    const initial = await first.next()
    using second = subscribeToPrivatePlanningState(player.client, target)
    await second.next()
    await first.next()

    // Act
    await using block = await concurrency.blockWrites(ordersTable)
    const left = player.client.gameplay.submitOrder.mutate({ ...target, payload })
    const writer = await concurrency.waitForBlockedQuery({ blockedBy: block.pid, command: "insert", table: ordersTable, lock: "table" })
    const right = Result.tryCatch(
      player.client.gameplay.submitOrder.mutate({ ...target, payload: { ...payload, buildingType: "TRADE_CENTER" } }),
    )
    await concurrency.waitForBlockedQuery({ blockedBy: writer, command: "select", table: turnsTable, lock: "row" })
    await block.release()

    // Assert
    const order = await left
    const rejected = await right
    Assert.isTrue(Result.isFailure(rejected))
    expect(rejected.error).toMatchObject({ message: OrderErrorResponses.BUILDING_RESERVED.message, data: { code: "CONFLICT" } })
    const expected = { ...initial, orders: [order] }
    expect(await first.next()).toStrictEqual(expected)
    expect(await second.next()).toStrictEqual(expected)
  })
})

// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer the authenticated API fixture and branded IDs.
async function startPlanning(server: ApiServer) {
  const player = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await player.client.games.create.mutate({
    configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
  })
  await player.client.games.startGame.mutate({ gameId })
  const view = await player.client.gameplay.getPlayerView.query({ gameId })
  const center = view.buildings.find((building) => building.type === "COMMAND_CENTER")
  Assert.isDefined(center)
  return {
    player,
    target: { gameId, turn: 1 },
    payload: { type: "construction", buildingId: center.id, buildingType: "MINE", site: 3 } as const,
  }
}
