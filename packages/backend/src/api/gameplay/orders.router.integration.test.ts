import { randomUUID } from "node:crypto"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { subscribeToOrders } from "#testing/readTurnState.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { CancelOrderError, CancelOrderErrorResponses } from "./cancelOrder.error.ts"
import { SubmitOrderError, SubmitOrderErrorResponses } from "./submitOrder.error.ts"

describe("gameplay orders", () => {
  it("should report a missing turn when a member subscribes before game start", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { client } = await server.createClient({ authenticated: true })
    const { createdGameId } = await client.games.create.mutate({ configuration: createGameConfigurationStub() })

    // Act
    using stream = subscribeToOrders(client, createdGameId)

    // Assert
    await expect(stream.next()).rejects.toMatchObject({ data: { code: "NOT_FOUND" }, message: "No turn found for this game." })
  })

  it("should send the player's full order list on connection, creation, cancellation and rollover", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await alice.client.games.create.mutate({ configuration: createGameConfigurationStub() })
    await bob.client.games.join.mutate({ gameId })
    await alice.client.games.startGame.mutate({ gameId })
    const gameTurn = { gameId, turn: 1 }
    const structure = {
      ...gameTurn,
      details: {
        type: OrderType.BUILD_STRUCTURE,
        planetId: randomUUID(),
        area: 1,
        buildingType: BuildingType.COMMAND_CENTER,
      },
    }
    const clientSuppliedId = randomUUID()
    const untrustedSubmission = { ...structure, id: clientSuppliedId, playerId: bob.account.id }
    await alice.client.gameplay.submitOrder.mutate(untrustedSubmission)
    const ship = { ...gameTurn, details: { type: OrderType.BUILD_SHIP } }
    await bob.client.gameplay.submitOrder.mutate(ship)
    const { turnProcessor } = await createTurnProcessorStub({ db })

    // Act & Assert
    using aliceStream = subscribeToOrders(alice.client, gameId)
    const aliceInitial = await aliceStream.next()
    const structureId = OrderIdSchema.parse(aliceInitial.orders[0]?.id)
    expect(structureId).not.toBe(clientSuppliedId)
    const expectedStructure = { ...structure, playerId: alice.account.id, id: structureId }
    expect(aliceInitial).toStrictEqual({ turn: 1, settings: {}, orders: [expectedStructure] })
    using bobStream = subscribeToOrders(bob.client, gameId)
    const bobInitial = await bobStream.next()
    const bobShipId = OrderIdSchema.parse(bobInitial.orders[0]?.id)
    expect(bobInitial).toStrictEqual({ turn: 1, settings: {}, orders: [{ ...ship, id: bobShipId, playerId: bob.account.id }] })

    await expect(alice.client.gameplay.submitOrder.mutate(ship)).resolves.toBeUndefined()
    const updated = await aliceStream.next()
    const shipId = OrderIdSchema.parse(updated.orders.find(({ details }) => details.type === OrderType.BUILD_SHIP)?.id)
    const expectedOrders = [expectedStructure, { ...ship, id: shipId, playerId: alice.account.id }].sort((a, b) => a.id.localeCompare(b.id))
    expect(updated).toStrictEqual({ turn: 1, settings: {}, orders: expectedOrders })
    {
      using reconnected = subscribeToOrders(alice.client, gameId)
      expect(await reconnected.next()).toStrictEqual({ turn: 1, settings: {}, orders: expectedOrders })
    }
    await alice.client.gameplay.cancelOrder.mutate({ ...gameTurn, orderId: shipId })
    await expect.poll(aliceStream.next).toStrictEqual({ turn: 1, settings: {}, orders: [expectedStructure] })
    await alice.client.gameplay.cancelOrder.mutate({ ...gameTurn, orderId: structureId })
    expect(await aliceStream.next()).toStrictEqual({ turn: 1, settings: {}, orders: [] })

    await alice.client.gameplay.updateReadiness.mutate({ ...gameTurn, isReady: true })
    await bob.client.gameplay.updateReadiness.mutate({ ...gameTurn, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    expect(await bobStream.next()).toStrictEqual({ turn: 2, settings: {}, orders: [] })
    expect(await aliceStream.next()).toStrictEqual({ turn: 2, settings: {}, orders: [] })
    await expect(bob.client.gameplay.submitOrder.mutate(ship)).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses[SubmitOrderError.TURN_NOT_OPEN],
    )
    await expect(bob.client.gameplay.cancelOrder.mutate({ ...gameTurn, orderId: bobShipId })).rejects.toMatchErrorResponse(
      CancelOrderErrorResponses[CancelOrderError.TURN_NOT_OPEN],
    )
    await expect(bob.client.gameplay.cancelOrder.mutate({ gameId, turn: 2, orderId: bobShipId })).rejects.toMatchObject({
      data: { code: "NOT_FOUND" },
    })
    await bob.client.gameplay.submitOrder.mutate({ ...ship, turn: 2 })
    expect(await bobStream.next()).toStrictEqual({
      turn: 2,
      settings: {},
      orders: [{ ...ship, turn: 2, id: expect.any(String), playerId: bob.account.id }],
    })
  })

  it("should enforce turn, readiness and ownership on order changes", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await alice.client.games.create.mutate({ configuration: createGameConfigurationStub() })
    await bob.client.games.join.mutate({ gameId })
    await alice.client.games.startGame.mutate({ gameId })
    const order = { gameId, turn: 1, details: { type: OrderType.MOVE_SHIP } }
    await alice.client.gameplay.submitOrder.mutate(order)
    using stream = subscribeToOrders(alice.client, gameId)
    const orderId = OrderIdSchema.parse((await stream.next()).orders[0]?.id)
    const cancel = { gameId, turn: 1, orderId }

    // Act & Assert
    await expect(bob.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(
      CancelOrderErrorResponses[CancelOrderError.ORDER_NOT_FOUND],
    )
    await expect(bob.client.gameplay.cancelOrder.mutate({ ...cancel, orderId: randomUUID() })).rejects.toMatchErrorResponse(
      CancelOrderErrorResponses[CancelOrderError.ORDER_NOT_FOUND],
    )
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await expect(alice.client.gameplay.submitOrder.mutate(order)).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses[SubmitOrderError.PLAYER_READY],
    )
    await expect(alice.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(
      CancelOrderErrorResponses[CancelOrderError.PLAYER_READY],
    )
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: false })
    await expect(alice.client.gameplay.submitOrder.mutate({ ...order, turn: 2 })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses[SubmitOrderError.TURN_NOT_OPEN],
    )
    await expect(alice.client.gameplay.cancelOrder.mutate({ ...cancel, turn: 2 })).rejects.toMatchErrorResponse(
      CancelOrderErrorResponses[CancelOrderError.TURN_NOT_OPEN],
    )
    await alice.client.gameplay.cancelOrder.mutate(cancel)
    for (const type of [OrderType.CLAIM_PLANET, OrderType.LOAD_CARGO, OrderType.UNLOAD_CARGO, OrderType.DONATE_RESOURCE]) {
      await expect(alice.client.gameplay.submitOrder.mutate({ gameId, turn: 1, details: { type } })).resolves.toBeUndefined()
    }
    const invalidStructure = { gameId, turn: 1, details: { type: OrderType.BUILD_STRUCTURE } }
    // @ts-expect-error Exercise the parser with the required construction fields missing.
    await expect(alice.client.gameplay.submitOrder.mutate(invalidStructure)).rejects.toMatchObject({
      data: { code: "BAD_REQUEST" },
    })
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await expect(alice.client.gameplay.submitOrder.mutate(order)).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses[SubmitOrderError.TURN_NOT_OPEN],
    )
    await expect(alice.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(
      CancelOrderErrorResponses[CancelOrderError.TURN_NOT_OPEN],
    )
  })
})
