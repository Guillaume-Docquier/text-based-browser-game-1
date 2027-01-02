import { Assert } from "@guillaume-docquier/tools-ts"
import { OrderId, OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readOrders } from "#testing/subscribeToTrpc.ts"
import { CancelOrderError, CancelOrderErrorResponses } from "./cancelOrder/cancelOrder.error.ts"
import { buildMine, buildSecondCommandCenter } from "./testing/construction.ts"
import { createGameWithNonPlayer } from "./testing/createGameWithNonPlayer.ts"
import { startCargoGame } from "./testing/startCargoGame.ts"
import { startGame } from "./testing/startGame.ts"

describe("gameplay.router.cancelOrder", () => {
  it("should reject an authenticated player who has not joined the unstarted game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { gameId, nonPlayer } = await createGameWithNonPlayer(server)

    // Act
    const result = nonPlayer.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: OrderId.create() })

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
  })

  it("should remove an existing order from the player's order list", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    const mine = await buildMine(player, gameId)
    await buildSecondCommandCenter(player, mine, db)
    const order = { ...mine, turn: 2, area: 4 }
    await player.client.gameplay.submitOrder.mutate(order)
    const initial = await readOrders(player.client, gameId)
    const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
    const cancel = { gameId, turn: 2, orderId }
    const retained = { ...order, area: 5 }
    await player.client.gameplay.submitOrder.mutate(retained)

    // Act
    await player.client.gameplay.cancelOrder.mutate(cancel)

    // Assert
    expect(await readOrders(player.client, gameId)).toStrictEqual({
      turn: 2,
      orders: [{ ...retained, cost: 7, playerId: player.account.id, id: expect.any(String) }],
    })
  })

  it("should require canceling the incoming cargo transfer first and release both reservations for reuse", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { owner, gameId, loadScout, transport, first, second, advanceToTurn } = await startCargoGame(server, db)
    const api = owner.client.gameplay
    await api.submitOrder.mutate(loadScout)
    await advanceToTurn(8)
    const unloadScout = { ...loadScout, turn: 8, from: loadScout.to, to: transport }
    const refillScout = { ...loadScout, turn: 8, resourceIds: [second.id] }
    await api.submitOrder.mutate(unloadScout)
    const [outgoing] = (await readOrders(owner.client, gameId)).orders
    Assert.isDefined(outgoing)
    await api.submitOrder.mutate(refillScout)
    const pending = await readOrders(owner.client, gameId)
    const incoming = pending.orders.find((order) => order.id !== outgoing.id)
    Assert.isDefined(incoming)
    const cancelOutgoing = { gameId, turn: 8, orderId: outgoing.id }

    // Act & Assert
    await expect(api.cancelOrder.mutate(cancelOutgoing)).rejects.toMatchErrorResponse(CancelOrderErrorResponses.INSUFFICIENT_CARGO_SPACE)
    expect(await readOrders(owner.client, gameId)).toStrictEqual(pending)

    await api.cancelOrder.mutate({ gameId, turn: 8, orderId: incoming.id })
    expect((await readOrders(owner.client, gameId)).orders).toStrictEqual([outgoing])
    await api.cancelOrder.mutate(cancelOutgoing)
    expect((await readOrders(owner.client, gameId)).orders).toStrictEqual([])

    await api.submitOrder.mutate(unloadScout)
    await api.submitOrder.mutate(refillScout)
    await advanceToTurn(9)
    const resolved = await api.getWorldView.query({ gameId })
    expect(resolved.inventory.filter((item) => [first.id, second.id].includes(item.id))).toStrictEqual([
      { ...first, location: transport },
      { ...second, location: loadScout.to },
    ])
  })

  it("should not cancel other players' orders", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const alice = await apiServer.createClient({ authenticated: true })
    const bob = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(alice, bob)

    await alice.client.gameplay.submitOrder.mutate(await buildMine(alice, gameId))
    const aliceOrdersBefore = await readOrders(alice.client, gameId)
    Assert.isDefined(aliceOrdersBefore.orders[0])

    await bob.client.gameplay.submitOrder.mutate(await buildMine(bob, gameId))
    const bobOrdersBefore = await readOrders(bob.client, gameId)
    Assert.isDefined(bobOrdersBefore.orders[0])

    const bobOrder = {
      gameId,
      turn: 1,
      orderId: bobOrdersBefore.orders[0].id,
    }

    // Act
    await alice.client.gameplay.cancelOrder.mutate(bobOrder)

    // Assert
    expect(await readOrders(alice.client, gameId)).toStrictEqual(aliceOrdersBefore)
    expect(await readOrders(bob.client, gameId)).toStrictEqual(bobOrdersBefore)
  })

  it("should succeed when no order has the requested ID", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
    const initial = await readOrders(player.client, gameId)

    // Act
    const result = await player.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: OrderId.create() })

    // Assert
    expect(result).toBeUndefined()
    expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
  })

  it("should succeed when the player cancels the same order twice", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
    const initial = await readOrders(player.client, gameId)
    const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
    const cancel = { gameId, turn: 1, orderId }
    await player.client.gameplay.cancelOrder.mutate(cancel)

    // Act
    const result = await player.client.gameplay.cancelOrder.mutate(cancel)

    // Assert
    expect(result).toBeUndefined()
    expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
  })

  it("should reject a malformed ID", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)

    // Act
    const result = player.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: "invalid" })

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
  })

  it("should reject an anonymous request", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const { client } = await apiServer.createClient({ authenticated: false })

    // Act
    const result = client.gameplay.cancelOrder.mutate({ gameId: 1, turn: 1, orderId: OrderId.create() })

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
  })

  it("should reject the request when the player is ready", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const opponent = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player, opponent)
    await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
    const initial = await readOrders(player.client, gameId)
    const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
    const cancel = { gameId, turn: 1, orderId }
    await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

    // Act
    const result = player.client.gameplay.cancelOrder.mutate(cancel)

    // Assert
    await expect(result).rejects.toMatchErrorResponse(CancelOrderErrorResponses[CancelOrderError.PLAYER_READY])
    expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
  })

  it("should reject the request for the wrong turn", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
    const initial = await readOrders(player.client, gameId)
    const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
    const cancel = { gameId, turn: 1, orderId }

    // Act
    const result = player.client.gameplay.cancelOrder.mutate({ ...cancel, turn: 2 })

    // Assert
    await expect(result).rejects.toMatchErrorResponse(CancelOrderErrorResponses[CancelOrderError.TURN_NOT_OPEN])
    expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
  })

  it("should reject the request after the turn closes", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    await player.client.gameplay.submitOrder.mutate(await buildMine(player, gameId))
    const initial = await readOrders(player.client, gameId)
    const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
    const cancel = { gameId, turn: 1, orderId }
    await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

    // Act
    const result = player.client.gameplay.cancelOrder.mutate(cancel)

    // Assert
    await expect(result).rejects.toMatchErrorResponse(CancelOrderErrorResponses[CancelOrderError.TURN_NOT_OPEN])
    expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
  })
})
