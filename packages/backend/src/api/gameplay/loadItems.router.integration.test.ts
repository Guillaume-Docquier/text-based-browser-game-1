import { Assert } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { aboard } from "#testing/loadTransports.ts"
import { readAcceptedOrders } from "#testing/readAcceptedOrders.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { stockColony } from "#testing/stockColony.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"
describe("load cargo", () => {
  it("should meet LOAD-0001 At a colony, a stationed ship can load public warehouse items and items its player owns. The player gains ownership of each awarded public item.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, homeShip, guestShip, warehouse, turn, players, visitorHome } = await stockColony(server, worker)
    const submit = owner.client.gameplay.submitOrder.mutate,
      visit = visitor.client.gameplay.submitOrder.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    await expect(
      visit({ gameId, turn, payload: { type: "load", shipId: guestShip.id, itemIds: [c.id, a.id] } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_UNAVAILABLE)
    await expect(visit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: [c.id] } })).rejects.toMatchErrorResponse(
      OrderErrorResponses.INVENTORY_UNAVAILABLE,
    )
    const remote = { type: "load" as const, shipId: homeShip.id, itemIds: [a.id], planetId: visitorHome.id }
    await expect(submit({ gameId, turn, payload: remote })).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
    await submit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: [a.id, d.id] } })
    await visit({ gameId, turn, payload: { type: "load", shipId: guestShip.id, itemIds: [c.id] } })
    await advanceTestTurn(gameId, turn, players, worker)
    const next = await read({ gameId })
    expect(next.ships.find((s) => s.id === homeShip.id)?.cargo).toStrictEqual(
      [aboard(a, homeShip), aboard(d, homeShip)].toSorted((x, y) => x.id.localeCompare(y.id)),
    )
    expect(next.ships.find((s) => s.id === guestShip.id)?.cargo).toStrictEqual([aboard(c, guestShip)])
  })

  it("should meet LOAD-0002 A pending load privately identifies the ship and selected warehouse items. Each distinct item requires one free cargo slot.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, homeShip, warehouse, turn } = await stockColony(server, worker)
    const submit = owner.client.gameplay.submitOrder.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    const foreignBefore = await visitor.client.gameplay.getPlayerView.query({ gameId })
    for (const ids of [
      [a.id, a.id],
      warehouse.items
        .filter((item) => item.ownerPlayerId === null)
        .slice(0, 5)
        .map((i) => i.id),
    ]) {
      await expect(submit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: ids } })).rejects.toMatchErrorResponse(
        OrderErrorResponses.ITEM_COUNT,
      )
    }
    await submit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: [d.id, a.id] } })
    const state = await read({ gameId })
    expect((await readAcceptedOrders(owner.client, { gameId, turn }, "load")).map(({ payload }) => payload)).toStrictEqual([
      {
        type: "load",
        shipId: homeShip.id,
        itemIds: [d.id, a.id],
      },
    ])
    expect(state.ships.find((s) => s.id === homeShip.id)).toMatchObject({ occupiedSlots: 0, cargoSize: 4, cargo: [] })
    expect(await visitor.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(foreignBefore)
  })

  it("should meet LOAD-0003 When a player has already committed an item to a pending order, reject another commitment for that same item by that player while preserving their other orders. Items produced, released or unloaded on N are first eligible to load on N+1.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, homeShip, guestShip, warehouse, turn, players, visitorHome } = await stockColony(server, worker)
    const submit = owner.client.gameplay.submitOrder.mutate,
      visit = visitor.client.gameplay.submitOrder.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    const release = owner.client.gameplay.submitOrder.mutate
    await release({ gameId, turn, payload: { type: "release", planetId: target.id, itemIds: [a.id] } })
    await expect(
      submit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: [b.id, a.id] } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_RESERVED)
    await submit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: [b.id] } })
    await expect(
      release({ gameId, turn, payload: { type: "release", planetId: target.id, itemIds: [b.id] } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_RESERVED)
    await expect(visit({ gameId, turn, payload: { type: "load", shipId: guestShip.id, itemIds: [a.id] } })).rejects.toMatchErrorResponse(
      OrderErrorResponses.ITEM_UNAVAILABLE,
    )
    await expect(
      owner.client.gameplay.submitOrder.mutate({
        gameId,
        turn,
        payload: { type: "movement", shipId: homeShip.id, destination: { kind: "planet", id: visitorHome.id } },
      }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.SHIP_RESERVED)
    await advanceTestTurn(gameId, turn, players, worker)
    await visit({ gameId, turn: turn + 1, payload: { type: "load", shipId: guestShip.id, itemIds: [a.id] } })
    const next = await read({ gameId })
    expect(next.ships.find((s) => s.id === homeShip.id)?.cargo).toStrictEqual([aboard(b, homeShip)])
    expect(
      next.warehouses.colonies.find((c) => c.planetId === target.id)?.items.filter((item) => item.ownerPlayerId === null),
    ).toContainEqual({ ...a, ownerPlayerId: null })
  })

  it("should meet LOAD-0004 When an owner cancels a pending load before planning closes, release that ship’s action, planned slots and item requests immediately. Other ships remain eligible and no mass or cargo changes until a valid load resolves.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, homeShip, guestShip, warehouse, turn } = await stockColony(server, worker)
    const submit = owner.client.gameplay.submitOrder.mutate,
      visit = visitor.client.gameplay.submitOrder.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    await submit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: [a.id, c.id] } })
    await visit({ gameId, turn, payload: { type: "load", shipId: guestShip.id, itemIds: [c.id] } })
    const [order] = await readAcceptedOrders(owner.client, { gameId, turn }, "load")
    Assert.isDefined(order)
    const cancel = { gameId, turn, orderId: order.id }
    await expect(visitor.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.ORDER_NOT_FOUND)
    await owner.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    await owner.client.gameplay.cancelOrder.mutate(cancel)
    const canceled = await read({ gameId })
    expect(await readAcceptedOrders(owner.client, { gameId, turn }, "load")).toStrictEqual([])
    expect(canceled.ships.find((s) => s.id === homeShip.id)).toMatchObject({ currentSpeed: 4, occupiedSlots: 0, cargo: [] })
    await submit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: [b.id] } })
    await visitor.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    await expect(visit({ gameId, turn, payload: { type: "load", shipId: guestShip.id, itemIds: [d.id] } })).rejects.toMatchErrorResponse(
      OrderErrorResponses.TURN_NOT_OPEN,
    )
    expect(await worker.processNextDueTurn()).toBe("processed")
    const next = await read({ gameId })
    expect(next.ships.find((s) => s.id === homeShip.id)?.cargo).toStrictEqual([aboard(b, homeShip)])
    expect(next.ships.find((s) => s.id === guestShip.id)?.cargo).toStrictEqual([aboard(c, guestShip)])
  })

  it("should meet TR-0016 When a load resolves, move only the awarded items from the warehouse to the ship, preserving identity and history. Increase departure mass only by those items’ mass, so the next trip uses the new speed.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, homeShip, guestShip, warehouse, turn, players, visitorHome } = await stockColony(server, worker)
    const submit = owner.client.gameplay.submitOrder.mutate,
      visit = visitor.client.gameplay.submitOrder.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    await submit({ gameId, turn, payload: { type: "load", shipId: homeShip.id, itemIds: [a.id, c.id] } })
    await visit({ gameId, turn, payload: { type: "load", shipId: guestShip.id, itemIds: [c.id, d.id] } })
    await advanceTestTurn(gameId, turn, players, worker)
    const next = await read({ gameId }),
      own = next.ships.find((s) => s.id === homeShip.id),
      guest = next.ships.find((s) => s.id === guestShip.id)
    Assert.isDefined(own)
    Assert.isDefined(guest)
    expect([...own.cargo, ...guest.cargo].map((item) => item.id).sort()).toStrictEqual([a.id, c.id, d.id].sort())
    expect(own.cargo).toContainEqual(aboard(a, own))
    expect(guest.cargo).toContainEqual(aboard(d, guest))
    const colony = next.warehouses.colonies.find((p) => p.planetId === target.id)
    Assert.isDefined(colony)
    expect(colony.items.filter((item) => item.ownerPlayerId !== null)).toContainEqual(b)
    for (const id of [a.id, c.id, d.id]) {
      expect(colony.items.map((i) => i.id)).not.toContain(id)
    }
    for (const ship of [own, guest]) {
      expect(ship.currentSpeed).toBe(Math.sqrt(64 / (4 + ship.cargo.length)))
    }
    await owner.client.gameplay.submitOrder.mutate({
      gameId,
      turn: turn + 1,
      payload: { type: "movement", shipId: own.id, destination: { kind: "planet", id: visitorHome.id } },
    })
    await advanceTestTurn(gameId, turn + 1, players, worker)
    const route = (await read({ gameId })).ships.find((s) => s.id === own.id)?.trip?.route
    Assert.isDefined(route)
    expect(route.speed).toBe(own.currentSpeed)
    expect(route.turns).toBe(Math.ceil(route.distance / own.currentSpeed))
  })
})
