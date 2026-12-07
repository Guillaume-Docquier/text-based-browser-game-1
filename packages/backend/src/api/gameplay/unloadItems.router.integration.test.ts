import { Assert } from "@guillaume-docquier/tools-ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { it, describe, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { loadTransports } from "#testing/loadTransports.ts"
import { readAcceptedOrders } from "#testing/readAcceptedOrders.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"
describe("unload cargo", () => {
  it("should meet UNLD-0001 A stationed ship can unload selected, distinct cargo items. A visitor delivers ownership to the colony owner. At home the player chooses owned or public inventory.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, turn, homeShip, guestShip, a, b, c, d, players } = await loadTransports(server, worker)
    const own = owner.client.gameplay.submitOrder.mutate,
      guest = visitor.client.gameplay.submitOrder.mutate
    // Act & Assert
    await expect(
      guest({ gameId, turn, payload: { type: "unload", shipId: guestShip.id, itemIds: [c.id], output: "public" } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.OUTPUT_UNAVAILABLE)
    await expect(
      own({ gameId, turn, payload: { type: "unload", shipId: homeShip.id, itemIds: [a.id, c.id], output: "owner" } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_UNAVAILABLE)
    await expect(
      own({ gameId, turn, payload: { type: "unload", shipId: homeShip.id, itemIds: [a.id, a.id], output: "owner" } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_COUNT)
    await expect(
      guest({ gameId, turn, payload: { type: "unload", shipId: homeShip.id, itemIds: [a.id], output: "owner" } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.INVENTORY_UNAVAILABLE)
    await own({ gameId, turn, payload: { type: "unload", shipId: homeShip.id, itemIds: [a.id], output: "public" } })
    await guest({ gameId, turn, payload: { type: "unload", shipId: guestShip.id, itemIds: [c.id], output: "owner" } })
    await advanceTestTurn(gameId, turn, players, worker)
    const view = await owner.client.gameplay.getPlayerView.query({ gameId }),
      warehouse = view.warehouses.colonies.find((p) => p.planetId === target.id)
    Assert.isDefined(warehouse)
    expect(warehouse.items.filter((item) => item.ownerPlayerId === null)).toContainEqual({
      ...a,
      location: { kind: "warehouse", planetId: target.id },
      ownerPlayerId: null,
    })
    expect(warehouse.items.filter((item) => item.ownerPlayerId !== null)).toContainEqual({
      ...c,
      location: { kind: "warehouse", planetId: target.id },
      ownerPlayerId: homeShip.ownerPlayerId,
    })
    expect(view.ships.find((s) => s.id === homeShip.id)?.cargo).toStrictEqual([b])
    expect(view.ships.find((s) => s.id === guestShip.id)?.cargo).toStrictEqual([d])
  })

  it("should meet UNLD-0002 A ship stationed at the Sun can unload selected cargo as a public delivery. Each delivered item remains visible and permanently ineligible for pickup.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, players, guestShip, c, d } = await loadTransports(server, worker)
    const sun = { kind: "star" as const, id: SUN_ID }
    const turn = await flyTo({ owner: visitor, gameId, players, worker, destination: sun })
    const read = owner.client.gameplay.getPlayerView.query,
      shipRead = visitor.client.gameplay.getPlayerView.query
    const arrivedCargo = (await shipRead({ gameId })).ships.find((s) => s.id === guestShip.id)?.cargo
    const arrivedC = arrivedCargo?.find((item) => item.id === c.id),
      arrivedD = arrivedCargo?.find((item) => item.id === d.id)
    Assert.isDefined(arrivedC)
    Assert.isDefined(arrivedD)
    expect(arrivedC.haulHistory.length).toBeGreaterThan(0)
    expect(arrivedD.haulHistory).toStrictEqual(arrivedC.haulHistory)
    const unload = { type: "unload" as const, shipId: guestShip.id, itemIds: [c.id], output: "public" as const }
    const submit = visitor.client.gameplay.submitOrder.mutate
    // Act & Assert
    await expect(submit({ gameId, turn, payload: { ...unload, output: "owner" } })).rejects.toMatchErrorResponse(
      OrderErrorResponses.OUTPUT_UNAVAILABLE,
    )
    await submit({
      gameId,
      turn,
      payload: unload,
    })
    const [plan] = await readAcceptedOrders(visitor.client, { gameId, turn }, "unload")
    Assert.isDefined(plan)
    expect((await read({ gameId })).warehouses.sun.items).toStrictEqual([])
    await visitor.client.gameplay.cancelOrder.mutate({ gameId, turn, orderId: plan.id })
    await advanceTestTurn(gameId, turn, players, worker)
    expect((await read({ gameId })).warehouses.sun.items).toStrictEqual([])
    expect((await read({ gameId })).swarm).toStrictEqual({ progress: 0, target: 24 })
    await submit({ gameId, turn: turn + 1, payload: unload })
    await advanceTestTurn(gameId, turn + 1, players, worker)
    const view = await read({ gameId }),
      delivery = {
        ...arrivedC,
        location: { kind: "sun" },
        ownerPlayerId: null,
        delivery: { turn: turn + 1, playerId: guestShip.ownerPlayerId },
      }
    expect(view.swarm).toStrictEqual({ progress: 1, target: 24 })
    expect(view.warehouses.sun.items).toStrictEqual([delivery])
    Assert.isTrue(delivery.type === "METAL")
    expect(delivery.producerPlayerId).not.toBe(guestShip.ownerPlayerId)
    expect(view.ships.find((s) => s.id === guestShip.id)?.cargo).toStrictEqual([arrivedD])
    await expect(
      visitor.client.gameplay.submitOrder.mutate({
        gameId,
        turn: turn + 2,
        payload: { type: "load", shipId: guestShip.id, itemIds: [c.id] },
      }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.INVENTORY_UNAVAILABLE)
    await advanceTestTurn(gameId, turn + 2, players, worker)
    expect((await read({ gameId })).warehouses.sun.items).toStrictEqual([delivery])
  })

  it("should meet UNLD-0003 A pending unload identifies the ship, cargo, destination and resulting ownership. Canceling the order frees the ship action and preserves the current cargo and speed.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, turn, homeShip, guestShip, a, b, c } = await loadTransports(server, worker)
    const own = owner.client.gameplay.submitOrder.mutate,
      read = owner.client.gameplay.getPlayerView.query,
      foreign = visitor.client.gameplay.getPlayerView.query
    const before = await read({ gameId }),
      visitorBefore = await foreign({ gameId })
    // Act & Assert
    await own({ gameId, turn, payload: { type: "unload", shipId: homeShip.id, itemIds: [b.id], output: "owner" } })
    expect(await foreign({ gameId })).toStrictEqual(visitorBefore)
    const state = await read({ gameId }),
      [order] = await readAcceptedOrders(owner.client, { gameId, turn }, "unload")
    Assert.isDefined(order)
    expect(order.payload).toStrictEqual({ type: "unload", shipId: homeShip.id, output: "owner", itemIds: [b.id] })
    expect(state.ships).toStrictEqual(before.ships)
    expect(state.ships.find((ship) => ship.id === order.payload.shipId)?.planetId).toBe(target.id)
    await visitor.client.gameplay.submitOrder.mutate({
      gameId,
      turn,
      payload: { type: "unload", shipId: guestShip.id, itemIds: [c.id], output: "owner" },
    })
    await owner.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    const cancel = { gameId, turn, orderId: order.id }
    await expect(visitor.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.ORDER_NOT_FOUND)
    await owner.client.gameplay.cancelOrder.mutate(cancel)
    const after = await read({ gameId })
    expect(await readAcceptedOrders(owner.client, { gameId, turn }, "unload")).toStrictEqual([])
    expect(after.ships).toStrictEqual(before.ships)
    expect(after.warehouses).toStrictEqual(before.warehouses)
    expect(await readAcceptedOrders(visitor.client, { gameId, turn }, "unload")).toHaveLength(1)
    await own({ gameId, turn, payload: { type: "unload", shipId: homeShip.id, itemIds: [a.id], output: "owner" } })
  })

  it("should meet UNLD-0004 When a ship unloads, loads a return shipment and departs, those actions require three different planning turns. A canceled Sun unload contributes no material, progress or points.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, turn, homeShip, guestShip, a, b, players, visitorHome } = await loadTransports(server, worker)
    const move = { type: "movement", shipId: homeShip.id, destination: { kind: "planet", id: visitorHome.id } } as const
    const load = { type: "load" as const, shipId: homeShip.id, itemIds: [a.id] }
    const submit = owner.client.gameplay.submitOrder.mutate
    // Act & Assert
    await submit({ gameId, turn, payload: { type: "unload", shipId: homeShip.id, itemIds: [a.id, b.id], output: "public" } })
    const guestLoad = { ...load, shipId: guestShip.id, itemIds: [b.id] }
    await expect(
      visitor.client.gameplay.submitOrder.mutate({
        gameId,
        turn,
        payload: guestLoad,
      }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_UNAVAILABLE)
    await expect(submit({ gameId, turn, payload: load })).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_UNAVAILABLE)
    await expect(submit({ gameId, turn, payload: move })).rejects.toMatchErrorResponse(OrderErrorResponses.SHIP_RESERVED)
    await advanceTestTurn(gameId, turn, players, worker)
    const emptied = await visitor.client.gameplay.getPlayerView.query({ gameId })
    expect(emptied.ships.find((s) => s.id === homeShip.id)).toMatchObject({ cargo: [], currentSpeed: 4 })
    await visitor.client.gameplay.submitOrder.mutate({
      gameId,
      turn: turn + 1,
      payload: guestLoad,
    })
    await submit({ gameId, turn: turn + 1, payload: load })
    await expect(
      submit({ gameId, turn: turn + 1, payload: { type: "unload", shipId: homeShip.id, itemIds: [a.id], output: "owner" } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_COUNT)
    await expect(submit({ gameId, turn: turn + 1, payload: move })).rejects.toMatchErrorResponse(OrderErrorResponses.SHIP_RESERVED)
    await advanceTestTurn(gameId, turn + 1, players, worker)
    await submit({ gameId, turn: turn + 2, payload: move })
    const loaded = await owner.client.gameplay.getPlayerView.query({ gameId })
    expect(loaded.ships.find((s) => s.id === homeShip.id)?.cargo).toStrictEqual([a])
    await advanceTestTurn(gameId, turn + 2, players, worker)
    const departed = await owner.client.gameplay.getPlayerView.query({ gameId })
    expect(departed.ships.find((s) => s.id === homeShip.id)?.trip?.route.speed).toBe(Math.sqrt(64 / 5))
  })
})
