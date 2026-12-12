import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readOrders } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"

describe("Construction orders", () => {
  it("should reserve an area privately, release it on cancellation, and construct the replacement when the turn resolves", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const clock = new ControlledClock()
    using apiServer = new ApiServer(await createApiStub({ db, clock }))
    const alice = await apiServer.createClient({ authenticated: true })
    const bob = await apiServer.createClient({ authenticated: true })
    const { createdGameId: gameId } = await alice.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await bob.client.games.join.mutate({ gameId })
    await alice.client.games.startGame.mutate({ gameId })
    const view = await alice.client.gameplay.getPlayerView.query({ gameId })
    const planets = view.galaxy.systems.flatMap(({ planets }) => planets)
    const opponentView = await bob.client.gameplay.getPlayerView.query({ gameId })
    const home = planets.find(({ ownerPlayerId }) => ownerPlayerId === view.player.id)
    const opponentHome = planets.find(({ ownerPlayerId }) => ownerPlayerId === opponentView.player.id)
    Assert.isDefined(home)
    Assert.isDefined(opponentHome)
    const { turn } = view
    const order = { gameId, turn, type: OrderType.BUILD_STRUCTURE, planetId: home.id, area: 3, buildingType: BuildingType.TRADE_CENTER }
    const replacement = { ...order, buildingType: BuildingType.REFINERY }
    const otherSite = { ...replacement, area: 4 }
    const { turnProcessor } = await createTurnProcessorStub({ db, clock })

    // Act & Assert
    await expect(alice.client.gameplay.submitOrder.mutate({ ...order, buildingType: BuildingType.COMMAND_CENTER })).rejects.toMatchObject({
      message: "This building cannot be constructed.",
    })
    expect(await readOrders(alice.client, gameId)).toStrictEqual({ turn, orders: [] })
    await expect(alice.client.gameplay.submitOrder.mutate({ ...order, planetId: opponentHome.id })).rejects.toMatchObject({
      message: "You do not own this planet.",
    })
    await expect(alice.client.gameplay.submitOrder.mutate({ ...order, area: 2 })).rejects.toMatchObject({
      message: "This area is unavailable for construction.",
    })
    await expect(alice.client.gameplay.submitOrder.mutate({ ...order, area: 10 })).rejects.toMatchObject({
      message: "This area is unavailable for construction.",
    })

    await alice.client.gameplay.submitOrder.mutate(order)
    const snapshot = await readOrders(alice.client, gameId)
    const orderId = OrderIdSchema.parse(snapshot.orders[0]?.id)
    expect(snapshot).toStrictEqual({ turn, orders: [{ ...order, id: orderId, playerId: alice.account.id }] })
    expect(await readOrders(bob.client, gameId)).toStrictEqual({ turn, orders: [] })
    const committedView = await bob.client.gameplay.getPlayerView.query({ gameId })
    expect(committedView.buildings).not.toContainEqual(expect.objectContaining({ planetId: home.id, area: 3 }))

    await expect(alice.client.gameplay.submitOrder.mutate(order)).rejects.toMatchObject({
      message: "This area is unavailable for construction.",
    })
    await expect(alice.client.gameplay.submitOrder.mutate(otherSite)).rejects.toMatchObject({
      message: "You have used all construction capacity on this planet.",
    })
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    await expect(alice.client.gameplay.cancelOrder.mutate({ gameId, turn, orderId })).rejects.toMatchObject({
      message: "Cancel readiness before changing orders.",
    })
    await expect(alice.client.gameplay.submitOrder.mutate(otherSite)).rejects.toMatchObject({
      message: "Cancel readiness before changing orders.",
    })

    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: false })
    await alice.client.gameplay.cancelOrder.mutate({ gameId, turn, orderId })
    expect(await readOrders(alice.client, gameId)).toStrictEqual({ turn, orders: [] })
    await alice.client.gameplay.submitOrder.mutate(replacement)
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")

    const nextView = await alice.client.gameplay.getPlayerView.query({ gameId })
    expect(nextView.turn).toBe(2)
    expect(nextView.player.credits).toBe(93)
    expect(nextView.buildings.filter(({ planetId }) => planetId === home.id).map(({ area, type }) => ({ area, type }))).toStrictEqual([
      { area: 1, type: BuildingType.COMMAND_CENTER },
      { area: 2, type: BuildingType.TRADE_CENTER },
      { area: 3, type: BuildingType.REFINERY },
    ])
    expect(await readOrders(alice.client, gameId)).toStrictEqual({ turn: 2, orders: [] })
    await expect(alice.client.gameplay.cancelOrder.mutate({ gameId, turn, orderId })).rejects.toMatchObject({
      message: "The turn is not open.",
    })
  })
})
