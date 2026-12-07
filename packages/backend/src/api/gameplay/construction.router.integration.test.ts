import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readAcceptedOrders } from "#testing/readAcceptedOrders.ts"
import { readTurnState } from "#testing/readTurnState.ts"
import { flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"

describe("construction planning", () => {
  it("should meet PVR-0005 When a player submits a valid construction order, only that player sees the building type, exact destination hex and credit cost as a plan, distinguishable from resolved buildings.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, home, command } = await startMatch(server)
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const turn = await flyTo({
      gameId,
      owner: bob,
      players: [alice, bob],
      worker: turnProcessor,
      destination: { kind: "planet", id: home.id },
    })
    command.turn = turn
    const before = await bob.client.gameplay.getPlayerView.query({ gameId })
    const ownBefore = await alice.client.gameplay.getPlayerView.query({ gameId })

    // Act
    await alice.client.gameplay.submitOrder.mutate(command)
    const mine = await alice.client.gameplay.getPlayerView.query({ gameId })
    const [order] = await readAcceptedOrders(alice.client, { gameId, turn }, "construction")
    Assert.isDefined(order)

    // Assert
    expect(order.payload).toStrictEqual({
      type: "construction",
      buildingId: command.payload.buildingId,
      site: 3,
      buildingType: "TRADE_CENTER",
    })
    expect(mine.player.creditBalance).toBe(ownBefore.player.creditBalance)
    expect(mine.buildings).toStrictEqual(ownBefore.buildings)
    expect(before.buildings.filter((b) => b.planetId === home.id)).toHaveLength(3)
    expect(await bob.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(before)
    await expect(bob.client.gameplay.cancelOrder.mutate({ gameId, turn, orderId: order.id })).rejects.toMatchErrorResponse(
      OrderErrorResponses.ORDER_NOT_FOUND,
    )
  })

  it("should meet CON-0001 When construction is planned, reserve the command center, the selected hex and the full price against the owner’s available turn-start balance. Other pending orders cannot commit those resources again.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, command } = await startMatch(server)
    const submit = alice.client.gameplay.submitOrder.mutate

    // Act & Assert
    await expect(bob.client.gameplay.submitOrder.mutate(command)).rejects.toMatchErrorResponse(OrderErrorResponses.BUILDING_UNAVAILABLE)
    for (const site of [0, 1, 2, 999]) {
      await expect(submit({ ...command, payload: { ...command.payload, site } })).rejects.toMatchErrorResponse(
        OrderErrorResponses.SITE_UNAVAILABLE,
      )
    }

    await submit(command)
    const reserved = await alice.client.gameplay.getPlayerView.query({ gameId })
    await expect(submit(command)).rejects.toMatchErrorResponse(OrderErrorResponses.BUILDING_RESERVED)

    expect(await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "construction")).toHaveLength(1)
    expect(reserved.player.creditBalance).toBe(100)
    expect(await alice.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(reserved)
  })

  it("should meet CON-0003 When a player cancels their construction order before resolution starts, clear only its preview and release its hex, command center and full price for immediate reuse that turn.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, gameId, command } = await startMatch(server)
    await alice.client.gameplay.submitOrder.mutate(command)
    const [first] = await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "construction")
    Assert.isDefined(first)
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    const cancel = { gameId, turn: 1, orderId: first.id }

    // Act
    await alice.client.gameplay.cancelOrder.mutate(cancel)
    const released = await alice.client.gameplay.getPlayerView.query({ gameId })
    const releasedOrders = await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "construction")
    await alice.client.gameplay.submitOrder.mutate(command)

    // Assert
    expect(releasedOrders).toStrictEqual([])
    expect(released.player.creditBalance).toBe(100)
    expect((await readTurnState(alice.client, gameId)).readinessByPlayerId[released.player.id]).toBe(true)
    await expect(alice.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.ORDER_NOT_FOUND)
    const [replacement] = await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "construction")
    expect(replacement?.payload).toMatchObject({ buildingId: command.payload.buildingId, site: 3, buildingType: "TRADE_CENTER" })
    expect(replacement?.id).not.toBe(first.id)
  })

  it("should meet CON-0004 When a player marks or unmarks readiness, follow the existing turn-closing rules. A canceled order has no effect, and an order cannot be changed once resolution has begun.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const clock = new ControlledClock()
    using server = new ApiServer(await createApiStub({ db, clock }))
    const { alice, bob, gameId, home, command } = await startMatch(server)
    await alice.client.gameplay.submitOrder.mutate(command)
    const [order] = await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "construction")
    Assert.isDefined(order)
    const cancel = { gameId, turn: 1, orderId: order.id }
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: false })
    await alice.client.gameplay.cancelOrder.mutate(cancel)

    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    // Act & Assert
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await expect(alice.client.gameplay.submitOrder.mutate(command)).rejects.toMatchErrorResponse(OrderErrorResponses.TURN_NOT_OPEN)
    await expect(alice.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.TURN_NOT_OPEN)
    const { turnProcessor } = await createTurnProcessorStub({ db, clock })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const next = await alice.client.gameplay.getPlayerView.query({ gameId })
    expect(next.turn).toBe(2)
    expect(next.player.creditBalance).toBe(110)
    expect(next.buildings.filter((building) => building.planetId === home.id)).toHaveLength(3)
    await expect(alice.client.gameplay.submitOrder.mutate(command)).rejects.toMatchErrorResponse(OrderErrorResponses.TURN_NOT_OPEN)
  })
})

// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer the authenticated API fixtures and branded game identifiers.
async function startMatch(server: ApiServer) {
  const alice = await server.createClient({ authenticated: true })
  const bob = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await alice.client.games.create.mutate({
    configuration: createGameConfigurationStub({ nbSeats: 2, mapGenerationSeed: 2 }),
  })
  await bob.client.games.join.mutate({ gameId })
  await alice.client.games.startGame.mutate({ gameId })
  const view = await alice.client.gameplay.getPlayerView.query({ gameId })
  const home = view.galaxy.systems.flatMap(({ planets }) => planets).find((planet) => planet.ownerPlayerId === view.player.id)
  Assert.isDefined(home)
  const center = view.buildings.find((building) => building.type === "COMMAND_CENTER" && building.planetId === home.id)
  Assert.isDefined(center)
  return {
    alice,
    bob,
    gameId,
    home,
    command: {
      gameId,
      turn: 1,
      payload: { type: "construction" as const, buildingId: center.id, buildingType: BuildingType.TRADE_CENTER, site: 3 },
    },
  }
}
