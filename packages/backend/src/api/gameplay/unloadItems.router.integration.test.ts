import { Assert } from "@guillaume-docquier/tools-ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { it, describe, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { loadTransports } from "#testing/loadTransports.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { LoadItemsErrorResponses } from "./loadItems.error.ts"
import { MoveShipErrorResponses } from "./moveShip.error.ts"
import { UnloadItemsErrorResponses } from "./unloadItems.error.ts"
describe("unload cargo", () => {
  it("should meet UNLD-0001 When a ship is stationed at a colony at turn start, its owner can use its action to unload selected distinct items already aboard. A visiting ship can unload only into private drop-off, and the planet owner’s ship can choose drop-off or public pickup.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, turn, homeShip, guestShip, a, b, c, d, players } = await loadTransports(server, worker)
    const common = { action: "submit" as const, gameId, turn, destination: { kind: "planet" as const, id: target.id } }
    const own = owner.client.gameplay.unloadItems.mutate,
      guest = visitor.client.gameplay.unloadItems.mutate
    // Act & Assert
    await expect(guest({ ...common, shipId: guestShip.id, pile: "PICKUP", itemIds: [c.id] })).rejects.toMatchErrorResponse(
      UnloadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(own({ ...common, shipId: homeShip.id, pile: "DROP_OFF", itemIds: [a.id, c.id] })).rejects.toMatchErrorResponse(
      UnloadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(own({ ...common, shipId: homeShip.id, pile: "DROP_OFF", itemIds: [a.id, a.id] })).rejects.toMatchErrorResponse(
      UnloadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(guest({ ...common, shipId: homeShip.id, pile: "DROP_OFF", itemIds: [a.id] })).rejects.toMatchErrorResponse(
      UnloadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await own({ ...common, shipId: homeShip.id, pile: "PICKUP", itemIds: [a.id] })
    await guest({ ...common, shipId: guestShip.id, pile: "DROP_OFF", itemIds: [c.id] })
    await advanceTestTurn(gameId, turn, players, worker)
    const view = await owner.client.gameplay.getPlayerView.query({ gameId }),
      piles = view.stockpiles.colonies.find((p) => p.planetId === target.id)
    Assert.isDefined(piles)
    expect(piles.pickup).toContainEqual(a)
    expect(piles.dropOff).toContainEqual(c)
    expect(view.ships.find((s) => s.id === homeShip.id)?.cargo).toStrictEqual([b])
    expect(view.ships.find((s) => s.id === guestShip.id)?.cargo).toStrictEqual([d])
  })

  it("should meet UNLD-0002 When a ship is stationed at the Sun, the same unload action delivers selected items into its single public drop-off pile. Every delivered item remains individually inspectable and permanently ineligible for pickup.", async () => {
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
    const common = { action: "submit" as const, gameId, turn, shipId: guestShip.id, destination: sun, itemIds: [c.id] },
      submit = visitor.client.gameplay.unloadItems.mutate
    // Act & Assert
    await expect(submit({ ...common, pile: "PICKUP" })).rejects.toMatchErrorResponse(UnloadItemsErrorResponses.SELECTION_UNAVAILABLE)
    await submit({ ...common, pile: "DROP_OFF" })
    const [plan] = (await shipRead({ gameId })).unloadOrders
    Assert.isDefined(plan)
    expect((await read({ gameId })).stockpiles.sun.dropOff).toStrictEqual([])
    await submit({ gameId, turn, action: "cancel", orderId: plan.id })
    await advanceTestTurn(gameId, turn, players, worker)
    expect((await read({ gameId })).stockpiles.sun.dropOff).toStrictEqual([])
    expect((await read({ gameId })).swarm).toStrictEqual({ progress: 0, target: 24 })
    await submit({ ...common, turn: turn + 1, pile: "DROP_OFF" })
    await advanceTestTurn(gameId, turn + 1, players, worker)
    const view = await read({ gameId }),
      delivery = { ...arrivedC, delivery: { turn: turn + 1, playerId: guestShip.ownerPlayerId } }
    expect(view.swarm).toStrictEqual({ progress: 1, target: 24 })
    expect(view.stockpiles.sun.dropOff).toStrictEqual([delivery])
    Assert.isTrue(delivery.type === "METAL")
    expect(delivery.producerPlayerId).not.toBe(guestShip.ownerPlayerId)
    expect(view.ships.find((s) => s.id === guestShip.id)?.cargo).toStrictEqual([arrivedD])
    await expect(
      visitor.client.gameplay.loadItems.mutate({
        action: "submit",
        gameId,
        turn: turn + 2,
        shipId: guestShip.id,
        planetId: c.originPlanetId,
        itemIds: [c.id],
      }),
    ).rejects.toMatchErrorResponse(LoadItemsErrorResponses.SELECTION_UNAVAILABLE)
    await advanceTestTurn(gameId, turn + 2, players, worker)
    expect((await read({ gameId })).stockpiles.sun.dropOff).toStrictEqual([delivery])
  })

  it("should meet UNLD-0003 When the owner plans an unload, the private preview identifies the ship, selected cargo items and destination pile. Canceling before planning closes frees its action, keeps the selected items aboard and preserves the current load and speed.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, turn, homeShip, guestShip, a, b, c } = await loadTransports(server, worker)
    const common = {
      action: "submit" as const,
      gameId,
      turn,
      destination: { kind: "planet" as const, id: target.id },
      pile: "DROP_OFF" as const,
    }
    const own = owner.client.gameplay.unloadItems.mutate,
      read = owner.client.gameplay.getPlayerView.query,
      foreign = visitor.client.gameplay.getPlayerView.query
    const before = await read({ gameId }),
      visitorBefore = await foreign({ gameId })
    // Act & Assert
    await own({ ...common, shipId: homeShip.id, itemIds: [b.id] })
    expect(await foreign({ gameId })).toStrictEqual(visitorBefore)
    const state = await read({ gameId }),
      [order] = state.unloadOrders
    Assert.isDefined(order)
    expect(order).toStrictEqual({ id: order.id, shipId: homeShip.id, destination: common.destination, pile: "DROP_OFF", itemIds: [b.id] })
    expect(state.ships).toStrictEqual(before.ships)
    await visitor.client.gameplay.unloadItems.mutate({ ...common, shipId: guestShip.id, itemIds: [c.id] })
    await owner.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
    const cancel = { gameId, turn, action: "cancel" as const, orderId: order.id }
    await expect(visitor.client.gameplay.unloadItems.mutate(cancel)).rejects.toMatchErrorResponse(UnloadItemsErrorResponses.ORDER_NOT_FOUND)
    await own(cancel)
    const after = await read({ gameId })
    expect(after.unloadOrders).toStrictEqual([])
    expect(after.ships).toStrictEqual(before.ships)
    expect(after.stockpiles).toStrictEqual(before.stockpiles)
    expect((await foreign({ gameId })).unloadOrders).toHaveLength(1)
    await own({ ...common, shipId: homeShip.id, itemIds: [a.id] })
  })

  it("should meet UNLD-0004 When a ship unloads, loads a return shipment and departs, those actions require three different planning turns. A canceled Sun unload contributes no material, progress or points.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, turn, homeShip, guestShip, a, b, players, visitorHome } = await loadTransports(server, worker)
    const destination = { kind: "planet" as const, id: target.id },
      move = { gameId, turn, action: "submit" as const, shipId: homeShip.id, destination: { kind: "planet" as const, id: visitorHome.id } }
    const common = { action: "submit" as const, gameId, turn, shipId: homeShip.id, planetId: target.id, itemIds: [a.id] }
    const load = owner.client.gameplay.loadItems.mutate,
      unload = owner.client.gameplay.unloadItems.mutate,
      fly = owner.client.gameplay.moveShip.mutate
    // Act & Assert
    await unload({ ...common, destination, pile: "PICKUP", itemIds: [a.id, b.id] })
    const guestLoad = { ...common, shipId: guestShip.id, itemIds: [b.id] }
    await expect(visitor.client.gameplay.loadItems.mutate(guestLoad)).rejects.toMatchErrorResponse(
      LoadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(load(common)).rejects.toMatchErrorResponse(LoadItemsErrorResponses.SELECTION_UNAVAILABLE)
    await expect(fly(move)).rejects.toMatchErrorResponse(MoveShipErrorResponses.SHIP_UNAVAILABLE)
    await advanceTestTurn(gameId, turn, players, worker)
    const emptied = await visitor.client.gameplay.getPlayerView.query({ gameId })
    expect(emptied.ships.find((s) => s.id === homeShip.id)).toMatchObject({ cargo: [], currentSpeed: 4 })
    await visitor.client.gameplay.loadItems.mutate({ ...guestLoad, turn: turn + 1 })
    await load({ ...common, turn: turn + 1 })
    await expect(unload({ ...common, turn: turn + 1, destination, pile: "DROP_OFF" })).rejects.toMatchErrorResponse(
      UnloadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(fly({ ...move, turn: turn + 1 })).rejects.toMatchErrorResponse(MoveShipErrorResponses.SHIP_UNAVAILABLE)
    await advanceTestTurn(gameId, turn + 1, players, worker)
    await fly({ ...move, turn: turn + 2 })
    const view = await owner.client.gameplay.getPlayerView.query({ gameId }),
      ship = view.ships.find((s) => s.id === homeShip.id)
    expect(ship?.cargo).toStrictEqual([a])
    expect(ship?.order?.route.speed).toBe(Math.sqrt(64 / 5))
  })
})
