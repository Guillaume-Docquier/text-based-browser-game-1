import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { it, describe, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readAcceptedOrders } from "#testing/readAcceptedOrders.ts"
import { readPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { readTurnPlan } from "#testing/readTurnPlan.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"
import type { PlayerView } from "./PlayerView.ts"

describe("shipyard production", () => {
  it("should meet YARD-0005 When the owner selects an eligible shipyard, Colony ship is a distinct 35-credit option alongside Transport and Scout. The build uses the same private preview, reservation, cancellation and resolved empty ship placement.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, yard, submit } = await startPair(server)
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const read = async (): Promise<PlayerView> => await alice.client.gameplay.getPlayerView.query({ gameId })
    const before = await bob.client.gameplay.getPlayerView.query({ gameId })
    const order = { ...submit, payload: { ...submit.payload, shipType: "COLONY_SHIP" as const } }
    // Act & Assert
    await alice.client.gameplay.submitOrder.mutate(order)
    const reserved = await read()
    expect((await readTurnPlan(alice.client, reserved)).available).toBe("65")
    const [plan] = await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "shipbuilding")
    Assert.isDefined(plan)
    expect(plan.payload).toStrictEqual({ type: "shipbuilding", buildingId: yard.id, shipType: "COLONY_SHIP" })
    expect(await bob.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(before)
    await alice.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: plan.id })
    const restored = await read()
    expect(await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "shipbuilding")).toStrictEqual([])
    expect((await readTurnPlan(alice.client, restored)).available).toBe("100")
    await alice.client.gameplay.submitOrder.mutate(order)
    await advanceTestTurn(gameId, 1, [alice, bob], turnProcessor)
    const settled = await read()
    expect(settled.player.creditBalanceExact).toBe("75")
    expect(settled.ships.filter((s) => s.type === "COLONY_SHIP")).toStrictEqual([
      expect.objectContaining({
        id: expect.stringMatching(/^C-/),
        ownerPlayerId: settled.player.id,
        planetId: yard.planetId,
        cargo: [],
        occupiedSlots: 0,
        currentSpeed: 4,
      }),
    ])
  })

  it("should meet PVR-0015 When a colony ship arrives at an unowned planet, it remains individually selectable at that planet and the planet remains unowned. Arrival does not issue a claim.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, yard, submit } = await startPair(server)
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const read = async (): Promise<PlayerView> => await alice.client.gameplay.getPlayerView.query({ gameId })
    await alice.client.gameplay.submitOrder.mutate({ ...submit, payload: { ...submit.payload, shipType: "COLONY_SHIP" } })
    await advanceTestTurn(gameId, 1, [alice, bob], turnProcessor)
    const departure = await read()
    const ship = departure.ships.find((s) => s.type === "COLONY_SHIP")
    const homeSystem = departure.galaxy.systems.find((s) => s.planets.some((p) => p.id === yard.planetId))
    Assert.isDefined(homeSystem)
    const target = homeSystem.planets.filter((p) => p.observation === "current").find((p) => p.ownerPlayerId === null)
    Assert.isDefined(ship)
    Assert.isDefined(target)
    // Act
    await alice.client.gameplay.submitOrder.mutate({
      gameId,
      turn: 2,
      payload: { type: "movement", shipId: ship.id, destination: { kind: "planet", id: target.id } },
    })
    await advanceTestTurn(gameId, 2, [alice, bob], turnProcessor)
    const arrival = await read()
    // Assert
    expect(arrival.ships.find((s) => s.id === ship.id)).toMatchObject({
      type: "COLONY_SHIP",
      ownerPlayerId: departure.player.id,
      planetId: target.id,
      starId: null,

      trip: null,
      cargo: [],
      occupiedSlots: 0,
    })
    expect(arrival.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)).toMatchObject({
      observation: "current",
      ownerPlayerId: null,
    })
    expect(arrival.buildings.filter((b) => b.planetId === target.id)).toStrictEqual([])
  })

  it("should meet YARD-0004 When the owner selects an eligible shipyard, Scout is a distinct 15-credit build option using the same private preview, reservation and cancellation as a transport. On resolution it creates one selectable empty scout at that yard.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, yard, submit } = await startPair(server)
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const build = alice.client.gameplay.submitOrder.mutate
    const scout = { ...submit, payload: { ...submit.payload, shipType: "SCOUT" as const } }
    const read = async (): Promise<PlayerView> => await alice.client.gameplay.getPlayerView.query({ gameId })
    const before = await bob.client.gameplay.getPlayerView.query({ gameId })
    // Act & Assert
    await build(scout)
    const reserved = await read()
    const [order] = await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "shipbuilding")
    Assert.isDefined(order)
    expect(order.payload).toStrictEqual({ type: "shipbuilding", buildingId: yard.id, shipType: "SCOUT" })
    expect((await readTurnPlan(alice.client, reserved)).available).toBe("85")
    expect(await bob.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(before)
    await alice.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId: order.id })
    const restored = await read()
    expect((await readTurnPlan(alice.client, restored)).available).toBe("100")
    expect(await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "shipbuilding")).toStrictEqual([])
    await build(scout)
    await advanceTestTurn(gameId, 1, [alice, bob], turnProcessor)
    const next = await read()
    expect(next.player.creditBalanceExact).toBe("95")
    expect(next.ships.filter((s) => s.type === "SCOUT")).toStrictEqual([
      expect.objectContaining({
        id: expect.stringMatching(/^S-/),
        ownerPlayerId: next.player.id,
        planetId: yard.planetId,
        cargo: [],
        occupiedSlots: 0,
        currentSpeed: 8,
      }),
    ])
  })

  it("should meet YARD-0001 When an owner selects a shipyard present on their planet at turn start, they can privately plan one transport for 25 credits. The preview identifies the specific yard, destination planet, ship type and full price.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, yard, submit } = await startPair(server)
    const before = await bob.client.gameplay.getPlayerView.query({ gameId })
    // Act
    await alice.client.gameplay.submitOrder.mutate(submit)
    const mine = await alice.client.gameplay.getPlayerView.query({ gameId })
    // Assert
    expect((await readAcceptedOrders(alice.client, { gameId, turn: 1 }, "shipbuilding")).map(({ payload }) => payload)).toStrictEqual([
      { type: "shipbuilding", buildingId: yard.id, shipType: "TRANSPORT" },
    ])
    expect((await readTurnPlan(alice.client, mine)).available).toBe("75")
    expect(mine.player.creditBalance).toBe(100)
    expect(mine.ships.filter((s) => s.ownerPlayerId === mine.player.id)).toHaveLength(1)
    await expect(alice.client.gameplay.submitOrder.mutate(submit)).rejects.toMatchErrorResponse(OrderErrorResponses.BUILDING_RESERVED)
    await expect(bob.client.gameplay.submitOrder.mutate(submit)).rejects.toMatchErrorResponse(OrderErrorResponses.BUILDING_UNAVAILABLE)
    expect(await bob.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(before)
  })

  it("should meet YARD-0002 When independent yards or command centers have pending orders, each actor reserves only its own action, and all their prices share the owner’s available turn-start credits.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, yard, center, submit } = await startPair(server)
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const construct = alice.client.gameplay.submitOrder.mutate
    const read = async (): Promise<PlayerView> => await alice.client.gameplay.getPlayerView.query({ gameId })
    const initialShips = new Set((await read()).ships.map((ship) => ship.id))
    const next = async (turn: number): Promise<void> => await advanceTestTurn(gameId, turn, [alice, bob], worker)
    const plannedYard = await construct({
      gameId,
      turn: 1,
      payload: { type: "construction", buildingId: center.id, buildingType: "SHIPYARD", site: 3 },
    })
    await expect(
      alice.client.gameplay.submitOrder.mutate({
        gameId,
        turn: 1,
        payload: { type: "shipbuilding", buildingId: plannedYard.id, shipType: "SCOUT" },
      }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.BUILDING_UNAVAILABLE)
    expect((await read()).buildings.filter((b) => b.planetId === yard.planetId).filter((b) => b.type === "SHIPYARD")).toHaveLength(1)
    await next(1)
    const yard2 = (await read()).buildings.filter((b) => b.planetId === yard.planetId).find((b) => b.site === 3)
    Assert.isDefined(yard2)
    expect(yard2.id).toBe(plannedYard.id)
    const build = alice.client.gameplay.submitOrder.mutate
    // Act & Assert
    await build({ ...submit, turn: 2 })
    await construct({ gameId, turn: 2, payload: { type: "construction", buildingId: center.id, buildingType: "TRADE_CENTER", site: 4 } })
    await expect(build({ ...submit, turn: 2, payload: { ...submit.payload, buildingId: yard2.id } })).rejects.toMatchErrorResponse(
      OrderErrorResponses.INSUFFICIENT_CREDITS,
    )
    expect((await readTurnPlan(alice.client, await read())).available).toBe("15")
    const [cc] = await readAcceptedOrders(alice.client, { gameId, turn: 2 }, "construction")
    Assert.isDefined(cc)
    await alice.client.gameplay.cancelOrder.mutate({ gameId, turn: 2, orderId: cc.id })
    await build({ ...submit, turn: 2, payload: { ...submit.payload, buildingId: yard2.id } })
    await next(2)
    const result = await read()
    expect(result.player.creditBalance).toBe(30)
    const built = result.ships.filter((ship) => ship.ownerPlayerId === result.player.id).filter((ship) => !initialShips.has(ship.id))
    expect(built).toHaveLength(2)
    for (const ship of built) {
      expect(ship).toMatchObject({
        type: "TRANSPORT",
        planetId: yard.planetId,
        cargo: [],

        thrust: 64,
        emptyMass: 4,
        cargoSize: 4,
      })
    }
    const [ship] = built
    Assert.isDefined(ship)
    await alice.client.gameplay.submitOrder.mutate({
      gameId,
      turn: 3,
      payload: { type: "movement", shipId: ship.id, destination: { kind: "star", id: SUN_ID } },
    })
  })

  it("should meet YARD-0003 When a player cancels a pending shipbuild before planning closes, release that yard and its full price immediately. Other yard and command-center orders remain submitted.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { alice, bob, gameId, yard, center, submit } = await startPair(server)
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const read = async (): Promise<PlayerView> => await alice.client.gameplay.getPlayerView.query({ gameId })
    const construct = alice.client.gameplay.submitOrder.mutate
    await construct({ gameId, turn: 1, payload: { type: "construction", buildingId: center.id, buildingType: "SHIPYARD", site: 3 } })
    await advanceTestTurn(gameId, 1, [alice, bob], worker)
    await advanceTestTurn(gameId, 2, [alice, bob], worker)
    const yard2 = (await read()).buildings.filter((b) => b.planetId === yard.planetId).find((b) => b.site === 3)
    Assert.isDefined(yard2)
    const build = alice.client.gameplay.submitOrder.mutate
    await build({ ...submit, turn: 3 })
    await build({ ...submit, turn: 3, payload: { ...submit.payload, buildingId: yard2.id } })
    await construct({ gameId, turn: 3, payload: { type: "construction", buildingId: center.id, buildingType: "TRADE_CENTER", site: 4 } })
    const before = await readPrivatePlanningState(alice.client, { gameId, turn: 3 })
    expect((await readTurnPlan(alice.client, await read())).available).toBe("0")
    const order = (await readAcceptedOrders(alice.client, { gameId, turn: 3 }, "shipbuilding")).find(
      (entry) => entry.payload.buildingId === yard.id,
    )
    Assert.isDefined(order)
    // Act
    const cancel = { gameId, turn: 3, orderId: order.id }
    await expect(bob.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.ORDER_NOT_FOUND)
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 3, isReady: true })
    await alice.client.gameplay.cancelOrder.mutate(cancel)
    const released = await readPrivatePlanningState(alice.client, { gameId, turn: 3 })
    expect((await readTurnPlan(alice.client, await read())).available).toBe("25")
    await build({ ...submit, turn: 3 })
    const replacement = (await readAcceptedOrders(alice.client, { gameId, turn: 3 }, "shipbuilding")).find(
      (o) => o.payload.buildingId === yard.id,
    )
    Assert.isDefined(replacement)
    await alice.client.gameplay.cancelOrder.mutate({ ...cancel, orderId: replacement.id })
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 3, isReady: true })
    await expect(build({ ...submit, turn: 3 })).rejects.toMatchErrorResponse(OrderErrorResponses.TURN_NOT_OPEN)
    await expect(alice.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.TURN_NOT_OPEN)
    expect(await worker.processNextDueTurn()).toBe("processed")
    // Assert
    expect(released.orders).toStrictEqual(before.orders.filter((o) => o.id !== order.id))
    const after = await read()
    expect(await readAcceptedOrders(alice.client, { gameId, turn: 4 }, "shipbuilding")).toStrictEqual([])
    expect(after.ships.filter((s) => s.ownerPlayerId === after.player.id)).toHaveLength(2)
    expect(after.player.creditBalance).toBe(35)
    expect(after.buildings).toContainEqual(expect.objectContaining({ planetId: yard.planetId, site: 4, type: "TRADE_CENTER" }))
  })
})

// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer the authenticated clients and branded entity identifiers.
async function startPair(server: ApiServer) {
  const alice = await server.createClient({ authenticated: true }),
    bob = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await alice.client.games.create.mutate({
    configuration: createGameConfigurationStub({ nbSeats: 2, mapGenerationSeed: 2 }),
  })
  await bob.client.games.join.mutate({ gameId })
  await alice.client.games.startGame.mutate({ gameId })
  const view = await alice.client.gameplay.getPlayerView.query({ gameId })
  const home = view.galaxy.systems.flatMap((s) => s.planets).find((p) => p.ownerPlayerId === view.player.id)
  const yard = view.buildings.find((b) => b.type === "SHIPYARD" && b.planetId === home?.id)
  Assert.isDefined(yard)
  const center = view.buildings.find((b) => b.planetId === yard.planetId && b.type === "COMMAND_CENTER")
  Assert.isDefined(center)
  return {
    alice,
    bob,
    gameId,
    yard,
    center,
    submit: { gameId, turn: 1, payload: { type: "shipbuilding" as const, buildingId: yard.id, shipType: "TRANSPORT" as const } },
  }
}
