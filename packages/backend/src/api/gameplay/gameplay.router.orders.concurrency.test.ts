import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ordersTable, playersTable, turnsTable } from "#lib/db/schema.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createConcurrencyTestDb } from "#testing/createConcurrencyTestDb.ts"
import { subscribeToOrders } from "#testing/subscribeToTrpc.ts"

describe("Order changes at turn closure", () => {
  it("should check remaining construction capacity after a competing order commits", async () => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { client, account } = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await client.games.create.mutate({ configuration: createGameConfigurationStub() })
    await client.games.startGame.mutate({ gameId })
    const view = await client.gameplay.getPlayerView.query({ gameId })
    const planet = view.galaxy.systems.flatMap((system) => system.planets).find((planet) => planet.ownerPlayerId === view.player.id)
    Assert.isDefined(planet)
    const first = { gameId, turn: 1, type: OrderType.BUILD_STRUCTURE, planetId: planet.id, area: 3, buildingType: BuildingType.MINE }
    await using block = await concurrency.blockWrites(ordersTable)
    const submitting = client.gameplay.submitOrder.mutate(first)
    const submittingPid = await concurrency.waitForBlockedQuery({
      blockedBy: block.pid,
      command: "insert",
      table: ordersTable,
      lock: "table",
    })

    // Act
    const competing = client.gameplay.submitOrder.mutate({ ...first, area: 4 })
    await concurrency.waitForBlockedQuery({ blockedBy: submittingPid, command: "select", table: turnsTable, lock: "row" })

    // Assert
    await Promise.all([
      expect(competing).rejects.toMatchObject({ message: "All construction capacity on this planet has been used this turn." }),
      block.release(),
      submitting,
    ])
    using stream = subscribeToOrders(client, gameId)
    expect((await stream.next()).orders).toStrictEqual([{ ...first, playerId: account.id, id: expect.any(String) }])
  })

  it.each(["submit", "cancel"] as const)("should reject %s after concurrent readiness closes the turn", async (operation) => {
    // Arrange
    await using postgres = await createConcurrencyTestDb()
    const { db, concurrency } = postgres
    using server = new ApiServer(await createApiStub({ db }))
    const { client, account } = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await client.games.create.mutate({ configuration: createGameConfigurationStub() })
    await client.games.startGame.mutate({ gameId })
    const order = { gameId, turn: 1, type: OrderType.BUILD_SHIP, shipyardId: BuildingId.create(), shipType: ShipType.SCOUT }
    await client.gameplay.submitOrder.mutate(order)
    using initialStream = subscribeToOrders(client, gameId)
    const id = OrderIdSchema.parse((await initialStream.next()).orders[0]?.id)
    await using block = await concurrency.blockWrites(playersTable)
    const closing = client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    const closingPid = await concurrency.waitForBlockedQuery({
      blockedBy: block.pid,
      command: "update",
      table: playersTable,
      lock: "table",
    })

    // Act
    const changes: Record<typeof operation, () => Promise<void>> = {
      submit: async () => await client.gameplay.submitOrder.mutate(order),
      cancel: async () => await client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: id }),
    }
    const change = changes[operation]()
    await concurrency.waitForBlockedQuery({ blockedBy: closingPid, command: "select", table: turnsTable, lock: "row" })

    // Assert
    await Promise.all([
      expect(change).rejects.toMatchObject({ data: { code: "CONFLICT" }, message: "The turn is not open." }),
      block.release(),
      closing,
    ])
    using stream = subscribeToOrders(client, gameId)
    expect(await stream.next()).toStrictEqual({ turn: 1, orders: [{ ...order, id, playerId: account.id }] })
  })
})
