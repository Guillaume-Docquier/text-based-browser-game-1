import { Assert } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { aboard } from "#testing/loadTransports.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { stockColony } from "#testing/stockColony.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { LoadItemsErrorResponses } from "./loadItems.error.ts"
import { MoveShipErrorResponses } from "./moveShip.error.ts"
import { ReleaseItemsErrorResponses } from "./releaseItems.error.ts"
describe("load cargo", () => {
  it("should meet LOAD-0001 At a colony, a stationed ship can load public warehouse items and items its player owns. The player gains ownership of each awarded public item.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, homeShip, guestShip, warehouse, turn, players, visitorHome } = await stockColony(server, worker)
    const common = { action: "submit" as const, gameId, turn, planetId: target.id },
      ownerLoad = { ...common, shipId: homeShip.id },
      guestLoad = { ...common, shipId: guestShip.id }
    const submit = owner.client.gameplay.loadItems.mutate,
      visit = visitor.client.gameplay.loadItems.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    await expect(visit({ ...guestLoad, itemIds: [c.id, a.id] })).rejects.toMatchErrorResponse(LoadItemsErrorResponses.SELECTION_UNAVAILABLE)
    await expect(visit({ ...ownerLoad, itemIds: [c.id] })).rejects.toMatchErrorResponse(LoadItemsErrorResponses.SELECTION_UNAVAILABLE)
    await expect(submit({ ...ownerLoad, planetId: visitorHome.id, itemIds: [a.id] })).rejects.toMatchErrorResponse(
      LoadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await submit({ ...ownerLoad, itemIds: [a.id, d.id] })
    await visit({ ...guestLoad, itemIds: [c.id] })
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
    const { owner, visitor, gameId, target, homeShip, warehouse, turn } = await stockColony(server, worker)
    const common = { action: "submit" as const, gameId, turn, planetId: target.id },
      ownerLoad = { ...common, shipId: homeShip.id }
    const submit = owner.client.gameplay.loadItems.mutate,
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
      await expect(submit({ ...ownerLoad, itemIds: ids })).rejects.toMatchErrorResponse(LoadItemsErrorResponses.SELECTION_UNAVAILABLE)
    }
    await submit({ ...ownerLoad, itemIds: [d.id, a.id] })
    const state = await read({ gameId })
    expect(state.loadOrders).toStrictEqual([
      {
        id: expect.any(String),
        shipId: homeShip.id,
        planetId: target.id,
        itemIds: [a.id, d.id].toSorted(),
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
    const common = { action: "submit" as const, gameId, turn, planetId: target.id },
      ownerLoad = { ...common, shipId: homeShip.id },
      guestLoad = { ...common, shipId: guestShip.id }
    const submit = owner.client.gameplay.loadItems.mutate,
      visit = visitor.client.gameplay.loadItems.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    const release = owner.client.gameplay.releaseItems.mutate
    await release({ ...common, itemIds: [a.id] })
    await expect(submit({ ...ownerLoad, itemIds: [b.id, a.id] })).rejects.toMatchErrorResponse(
      LoadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await submit({ ...ownerLoad, itemIds: [b.id] })
    await expect(release({ ...common, itemIds: [b.id] })).rejects.toMatchErrorResponse(ReleaseItemsErrorResponses.SELECTION_UNAVAILABLE)
    await expect(visit({ ...guestLoad, itemIds: [a.id] })).rejects.toMatchErrorResponse(LoadItemsErrorResponses.SELECTION_UNAVAILABLE)
    await expect(
      owner.client.gameplay.moveShip.mutate({
        action: "submit",
        gameId,
        turn,
        shipId: homeShip.id,
        destination: { kind: "planet", id: visitorHome.id },
      }),
    ).rejects.toMatchErrorResponse(MoveShipErrorResponses.SHIP_UNAVAILABLE)
    await advanceTestTurn(gameId, turn, players, worker)
    await visit({ ...guestLoad, turn: turn + 1, itemIds: [a.id] })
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
    const { owner, visitor, gameId, target, homeShip, guestShip, warehouse, turn } = await stockColony(server, worker)
    const common = { action: "submit" as const, gameId, turn, planetId: target.id },
      ownerLoad = { ...common, shipId: homeShip.id },
      guestLoad = { ...common, shipId: guestShip.id }
    const submit = owner.client.gameplay.loadItems.mutate,
      visit = visitor.client.gameplay.loadItems.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    await submit({ ...ownerLoad, itemIds: [a.id, c.id] })
    await visit({ ...guestLoad, itemIds: [c.id] })
    const [order] = (await read({ gameId })).loadOrders
    Assert.isDefined(order)
    const cancel = { gameId, turn, action: "cancel" as const, orderId: order.id }
    await expect(visit(cancel)).rejects.toMatchErrorResponse(LoadItemsErrorResponses.ORDER_NOT_FOUND)
    await owner.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    await submit(cancel)
    const canceled = await read({ gameId })
    expect(canceled.loadOrders).toStrictEqual([])
    expect(canceled.ships.find((s) => s.id === homeShip.id)).toMatchObject({ currentSpeed: 4, occupiedSlots: 0, cargo: [] })
    await submit({ ...ownerLoad, itemIds: [b.id] })
    await visitor.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    await expect(visit({ ...guestLoad, itemIds: [d.id] })).rejects.toMatchErrorResponse(LoadItemsErrorResponses.TURN_NOT_OPEN)
    expect(await worker.processNextDueTurn()).toBe("processed")
    const next = await read({ gameId })
    expect(next.ships.find((s) => s.id === homeShip.id)?.cargo).toStrictEqual([aboard(b, homeShip)])
    expect(next.ships.find((s) => s.id === guestShip.id)?.cargo).toStrictEqual([aboard(c, guestShip)])
  })

  it("should meet TR-0016 When a load resolves, move only the awarded items from their source piles to the ship, preserving identity and history. Increase departure mass only by those items’ mass, so the next trip uses the new speed.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, homeShip, guestShip, warehouse, turn, players, visitorHome } = await stockColony(server, worker)
    const common = { action: "submit" as const, gameId, turn, planetId: target.id },
      ownerLoad = { ...common, shipId: homeShip.id },
      guestLoad = { ...common, shipId: guestShip.id }
    const submit = owner.client.gameplay.loadItems.mutate,
      visit = visitor.client.gameplay.loadItems.mutate,
      read = owner.client.gameplay.getPlayerView.query
    const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
      [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    // Act & Assert
    await submit({ ...ownerLoad, itemIds: [a.id, c.id] })
    await visit({ ...guestLoad, itemIds: [c.id, d.id] })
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
    await owner.client.gameplay.moveShip.mutate({
      action: "submit",
      gameId,
      turn: turn + 1,
      shipId: own.id,
      destination: { kind: "planet", id: visitorHome.id },
    })
    const route = (await read({ gameId })).ships.find((s) => s.id === own.id)?.order?.route
    Assert.isDefined(route)
    expect(route.speed).toBe(own.currentSpeed)
    expect(route.turns).toBe(Math.ceil(route.distance / own.currentSpeed))
  })
})
