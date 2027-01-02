import { Assert, branded } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readOrders, subscribeToOrders } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { GetOrdersError, GetOrdersErrorResponses } from "./orders/getOrders.error.ts"
import { buildMine, buildSecondCommandCenter } from "./testing/construction.ts"
import { createGameWithNonPlayer } from "./testing/createGameWithNonPlayer.ts"
import { startCargoGame } from "./testing/startCargoGame.ts"
import { startGame } from "./testing/startGame.ts"

describe("gameplay.router.orders", () => {
  it("should reject an authenticated player who has not joined the unstarted game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { gameId, nonPlayer } = await createGameWithNonPlayer(server)

    // Act
    const result = readOrders(nonPlayer.client, gameId)

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
  })

  it("should send the player's current order list on connection", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const opponent = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player, opponent)
    const order = await buildMine(player, gameId)
    await player.client.gameplay.submitOrder.mutate(order)
    await opponent.client.gameplay.submitOrder.mutate(await buildMine(opponent, gameId))

    // Act
    using stream = subscribeToOrders(player.client, gameId)
    const initial = await stream.next()

    // Assert
    expect(initial).toStrictEqual({ turn: 1, orders: [{ ...order, cost: 7, playerId: player.account.id, id: expect.any(String) }] })
  })

  it("should show a pending cargo transfer only to its owner and clear it next turn", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { owner, visitor, gameId, loadScout, advanceToTurn } = await startCargoGame(server, db)
    await owner.client.gameplay.submitOrder.mutate(loadScout)

    // Act
    const ownerOrders = await readOrders(owner.client, gameId)
    const visitorOrders = await readOrders(visitor.client, gameId)
    await advanceToTurn(8)
    const nextTurn = await readOrders(owner.client, gameId)

    // Assert
    expect(ownerOrders).toMatchObject({ turn: 7, orders: [loadScout] })
    expect(visitorOrders).toStrictEqual({ turn: 7, orders: [] })
    expect(nextTurn).toStrictEqual({ turn: 8, orders: [] })
  })

  it("should send the updated list to a connected subscriber when the player submits an order", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    const mine = await buildMine(player, gameId)
    await buildSecondCommandCenter(player, mine, db)
    const order = { ...mine, turn: 2, area: 5 }
    await player.client.gameplay.submitOrder.mutate({ ...order, area: 4 })
    using stream = subscribeToOrders(player.client, gameId)
    const initial = await stream.next()

    // Act
    await player.client.gameplay.submitOrder.mutate(order)
    const updated = await stream.next()

    // Assert
    expect(initial.orders).toHaveLength(1)
    expect(updated).toStrictEqual({
      turn: 2,
      orders: expect.arrayContaining([...initial.orders, { ...order, cost: 7, playerId: player.account.id, id: expect.any(String) }]),
    })
    expect(updated.orders).toHaveLength(2)
  })

  it("should send the updated list to a connected subscriber when the player cancels an order", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
    using stream = subscribeToOrders(player.client, gameId)
    const initial = await stream.next()
    const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
    const cancel = { gameId, turn: 1, orderId }

    // Act
    await player.client.gameplay.cancelOrder.mutate(cancel)
    const updated = await stream.next()

    // Assert
    expect(updated).toStrictEqual({ turn: 1, orders: [] })
  })

  it("should send the current list to a connected subscriber when the turn completes", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    const view = await player.client.gameplay.getWorldView.query({ gameId })
    const homeBuilding = view.buildings[0]
    Assert.isDefined(homeBuilding)
    await player.client.gameplay.submitOrder.mutate({
      gameId,
      turn: 1,
      type: OrderType.BUILD_STRUCTURE,
      planetId: homeBuilding.planetId,
      area: 3,
      buildingType: BuildingType.MINE,
    })
    await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    const { turnProcessor } = await createTurnProcessorStub({ db })
    using stream = subscribeToOrders(player.client, gameId)
    const initial = await stream.next()

    // Act
    const result = await turnProcessor.processNextDueTurn()

    // Assert
    expect(result).toBe("processed")
    expect(initial.turn).toBe(1)
    expect(initial.orders).toHaveLength(1)
    expect(await stream.next()).toStrictEqual({ turn: 2, orders: [] })
  })

  it("should reject an anonymous subscription", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const { client } = await apiServer.createClient({ authenticated: false })

    // Act
    const result = readOrders(client, branded<GameId>(1))

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
  })

  it("should report a missing turn when a member subscribes before game start", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const { createdGameId } = await player.client.games.create.mutate({ configuration: createGameConfigurationStub() })

    // Act
    const result = readOrders(player.client, createdGameId)

    // Assert
    await expect(result).rejects.toMatchErrorResponse(GetOrdersErrorResponses[GetOrdersError.TURN_NOT_FOUND])
  })
})
