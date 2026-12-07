import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readAcceptedOrders } from "#testing/readAcceptedOrders.ts"
import { readTurnPlan } from "#testing/readTurnPlan.ts"
import { readTurnState } from "#testing/readTurnState.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"

describe("ship movement", () => {
  it("should meet MOVE-0001 When a player submits a move, reserve its full price from available turn-start credits and reserve only that ship’s action. Other ships can receive independent orders.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, submit, home, ship } = await startMatch(server)
    const before = await bob.client.gameplay.getPlayerView.query({ gameId })
    // Act & Assert
    await expect(bob.client.gameplay.submitOrder.mutate(submit)).rejects.toMatchErrorResponse(OrderErrorResponses.SHIP_UNAVAILABLE)
    await expect(
      alice.client.gameplay.submitOrder.mutate({ ...submit, payload: { ...submit.payload, destination: { kind: "planet", id: home.id } } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.DESTINATION_UNAVAILABLE)
    await alice.client.gameplay.submitOrder.mutate(submit)
    await expect(alice.client.gameplay.submitOrder.mutate(submit)).rejects.toMatchErrorResponse(OrderErrorResponses.SHIP_RESERVED)
    const planned = await alice.client.gameplay.getPlayerView.query({ gameId })
    const plan = await readTurnPlan(alice.client, planned)
    const order = plan.accepted[0]?.order
    const departure = plan.accepted[0]?.effects.find((effect) => effect.type === "depart")
    Assert.isDefined(departure)
    Assert.isDefined(order)
    expect(order.payload).toStrictEqual({ type: "movement", shipId: ship.id, destination: submit.payload.destination })
    expect(departure.route).toMatchObject({ origin: { id: home.id }, destination: submit.payload.destination, speed: 4 })
    expect(planned.player.creditBalance).toBe(100)
    expect(Number(plan.available)).toBeCloseTo(100 - departure.route.cost)
    expect(await bob.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(before)
    const { turnProcessor } = await createTurnProcessorStub({ db })
    await advanceTestTurn(gameId, 1, [alice, bob], turnProcessor)
    const departed = await alice.client.gameplay.getPlayerView.query({ gameId })
    expect(departed.ships.find((s) => s.id === ship.id)?.trip?.route).toMatchObject({
      destination: submit.payload.destination,
      speed: 4,
      cost: departure.route.cost,
    })
    expect(departed.player.creditBalance).toBeCloseTo(110 - departure.route.cost)
  })

  it("should meet MOVE-0002 When the owner cancels a pending move during open planning, remove its route preview and release the full price and the ship’s action immediately. The ship stays at its origin and can be ordered again in that turn.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, submit, home, ship } = await startMatch(server)
    await alice.client.gameplay.submitOrder.mutate(submit)
    const [order] = await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "movement")
    Assert.isDefined(order)
    const cancel = { gameId, turn: 1, orderId: order.id }
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    // Act & Assert
    await expect(bob.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.ORDER_NOT_FOUND)
    await alice.client.gameplay.cancelOrder.mutate(cancel)
    const cleared = await alice.client.gameplay.getPlayerView.query({ gameId })
    expect(cleared.ships.find((s) => s.id === ship.id)).toMatchObject({ planetId: home.id, trip: null })
    expect((await readTurnPlan(alice.client, cleared)).available).toBe("100")
    expect((await readTurnState(alice.client, gameId)).readinessByPlayerId[cleared.player.id]).toBe(true)
    await alice.client.gameplay.submitOrder.mutate(submit)
    await expect(alice.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.ORDER_NOT_FOUND)
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await expect(alice.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.TURN_NOT_OPEN)
  })

  it("should meet PVR-0007 When another player can see a foreign ship in transit, their player view exposes its current sighting and omits its destination, route and remaining travel. The owner can still inspect the full trip.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const { alice, bob, gameId, submit, ship, home } = await startMatch(server)
    const { turnProcessor } = await createTurnProcessorStub({ db, clock })
    const turn = await flyTo({
      gameId,
      owner: bob,
      players: [alice, bob],
      worker: turnProcessor,
      destination: { kind: "planet", id: home.id },
    })
    const bobView = await bob.client.gameplay.getPlayerView.query({ gameId })
    const guest = bobView.ships.find((s) => s.ownerPlayerId === bobView.player.id)
    Assert.isDefined(guest)
    await alice.client.gameplay.submitOrder.mutate({ ...submit, turn })
    await bob.client.gameplay.submitOrder.mutate({ ...submit, turn, payload: { ...submit.payload, shipId: guest.id } })
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    // Act
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const owner = (await alice.client.gameplay.getPlayerView.query({ gameId })).ships.find((s) => s.id === ship.id)
    const sighting = (await bob.client.gameplay.getPlayerView.query({ gameId })).ships.find((s) => s.id === ship.id)
    // Assert
    expect(owner).toMatchObject({
      trip: { completedTurns: 1, route: { destination: submit.payload.destination } },
      position: { x: expect.any(Number), y: expect.any(Number) },
    })
    expect(sighting).toStrictEqual({ ...ship, planetId: null, starId: null, trip: null, position: owner?.position })
    expect(await turnProcessor.processNextDueTurn()).toBe("idle")
    await expect(alice.client.gameplay.submitOrder.mutate({ ...submit, turn: turn + 1 })).rejects.toMatchErrorResponse(
      OrderErrorResponses.SHIP_UNAVAILABLE,
    )
  })
})

// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer authenticated clients and branded game identifiers from the public API.
async function startMatch(server: ApiServer) {
  const alice = await server.createClient({ authenticated: true })
  const bob = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await alice.client.games.create.mutate({
    configuration: createGameConfigurationStub({ nbSeats: 2, mapGenerationSeed: 1234 }),
  })
  await bob.client.games.join.mutate({ gameId })
  await alice.client.games.startGame.mutate({ gameId })
  const view = await alice.client.gameplay.getPlayerView.query({ gameId })
  const ship = view.ships.find((s) => s.ownerPlayerId === view.player.id)
  Assert.isDefined(ship)
  const home = view.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === ship.planetId)
  Assert.isDefined(home)
  const star = view.galaxy.systems.map((s) => s.star).find((s) => Math.hypot(s.x - home.x, s.y - home.y) > 4.1)
  Assert.isDefined(star)
  return {
    alice,
    bob,
    gameId,
    home,
    ship,
    submit: {
      gameId,
      turn: 1,
      payload: { type: "movement" as const, shipId: ship.id, destination: { kind: "star" as const, id: star.id } },
    },
  }
}
