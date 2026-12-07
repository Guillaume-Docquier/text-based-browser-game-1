import { Assert } from "@guillaume-docquier/tools-ts"
import { ItemIdSchema } from "shared/domain/world/Item.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { establishMine } from "#testing/establishMine.ts"
import { readAcceptedOrders } from "#testing/readAcceptedOrders.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"
describe("stockpile releases", () => {
  it("should meet REL-0001 A player can release owned warehouse items to public ownership. Release preserves their warehouse location, identity and history.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, mine } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    await owner.client.gameplay.setMineOutput.mutate({ gameId, turn: 6, mineId: mine.id, output: "public" })
    await advanceTestTurn(gameId, 6, [owner, visitor], worker)
    const read = owner.client.gameplay.getPlayerView.query
    const view = await read({ gameId }),
      colony = view.warehouses.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a, b] = colony.items.filter((item) => item.ownerPlayerId !== null),
      pickup = colony.items.find((item) => item.ownerPlayerId === null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(pickup)
    const common = { gameId, turn: 7, planetId: target.id }
    const submit = owner.client.gameplay.submitOrder.mutate
    // Act & Assert
    await expect(
      visitor.client.gameplay.submitOrder.mutate({
        gameId,
        turn: common.turn,
        payload: { type: "release", planetId: common.planetId, itemIds: [a.id] },
      }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.INVENTORY_UNAVAILABLE)
    for (const [bad, rejection] of [
      [pickup.id, OrderErrorResponses.ITEM_UNAVAILABLE],
      [ItemIdSchema.parse("missing"), OrderErrorResponses.ITEM_UNAVAILABLE],
      [a.id, OrderErrorResponses.ITEM_COUNT],
    ] as const) {
      await expect(
        submit({ gameId, turn: common.turn, payload: { type: "release", planetId: common.planetId, itemIds: [a.id, bad] } }),
      ).rejects.toMatchErrorResponse(rejection)
    }
    expect(await readAcceptedOrders(owner.client, { gameId, turn: common.turn }, "release")).toStrictEqual([])
    await submit({ gameId, turn: common.turn, payload: { type: "release", planetId: common.planetId, itemIds: [a.id] } })
    await advanceTestTurn(gameId, 7, [owner, visitor], worker)
    const after = (await read({ gameId })).warehouses.colonies.find((c) => c.planetId === target.id)
    expect(after?.items.filter((item) => item.ownerPlayerId !== null)).toStrictEqual([b])
    expect(after?.items.filter((item) => item.ownerPlayerId === null)).toContainEqual({ ...a, ownerPlayerId: null })
  })

  it("should meet REL-0002 A pending release privately identifies the colony and selected items. Those items remain committed until cancellation or settlement.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    await advanceTestTurn(gameId, 6, [owner, visitor], worker)
    const read = owner.client.gameplay.getPlayerView.query
    const view = await read({ gameId }),
      colony = view.warehouses.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a, b, c, d] = colony.items.filter((item) => item.ownerPlayerId !== null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    const submit = owner.client.gameplay.submitOrder.mutate,
      common = { gameId, turn: 7, planetId: target.id }
    // Act
    await submit({ gameId, turn: common.turn, payload: { type: "release", planetId: common.planetId, itemIds: [c.id, a.id] } })
    await expect(
      submit({ gameId, turn: common.turn, payload: { type: "release", planetId: common.planetId, itemIds: [b.id, c.id] } }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.ITEM_RESERVED)
    await submit({ gameId, turn: common.turn, payload: { type: "release", planetId: common.planetId, itemIds: [b.id, d.id] } })
    const after = await read({ gameId })
    // Assert
    expect(await readAcceptedOrders(owner.client, { gameId, turn: common.turn }, "release")).toHaveLength(2)
    for (const ids of [
      [c.id, a.id],
      [b.id, d.id],
    ]) {
      expect(
        (await readAcceptedOrders(owner.client, { gameId, turn: common.turn }, "release")).map(({ payload }) => payload),
      ).toContainEqual({ type: "release", planetId: target.id, itemIds: ids })
    }
    expect(after.warehouses).toStrictEqual(view.warehouses)
    expect(after.player.creditBalanceExact).toBe(view.player.creditBalanceExact)
  })

  it("should meet REL-0003 Canceling a release removes its preview and frees its item commitments immediately. The items retain their ownership and location.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    const read = owner.client.gameplay.getPlayerView.query
    const view = await read({ gameId }),
      colony = view.warehouses.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a, b] = colony.items.filter((item) => item.ownerPlayerId !== null)
    Assert.isDefined(a)
    Assert.isDefined(b)
    const mutate = owner.client.gameplay.submitOrder.mutate,
      common = { gameId, turn: 6, planetId: target.id }
    await mutate({ gameId, turn: common.turn, payload: { type: "release", planetId: common.planetId, itemIds: [a.id] } })
    await mutate({ gameId, turn: common.turn, payload: { type: "release", planetId: common.planetId, itemIds: [b.id] } })
    const orders = await readAcceptedOrders(owner.client, { gameId, turn: common.turn }, "release")
    const first = orders.find((o) => o.payload.itemIds.includes(a.id)),
      second = orders.find((o) => o.payload.itemIds.includes(b.id))
    Assert.isDefined(first)
    Assert.isDefined(second)
    // Act & Assert
    await owner.client.gameplay.updateReadiness.mutate({ gameId, turn: 6, isReady: true })
    const cancel = { gameId, turn: 6, orderId: first.id }
    await expect(visitor.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.ORDER_NOT_FOUND)
    await owner.client.gameplay.cancelOrder.mutate(cancel)
    const after = await read({ gameId })
    expect(await readAcceptedOrders(owner.client, { gameId, turn: common.turn }, "release")).toStrictEqual([second])
    expect(after.warehouses).toStrictEqual(view.warehouses)
    await mutate({ gameId, turn: common.turn, payload: { type: "release", planetId: common.planetId, itemIds: [a.id] } })
    await visitor.client.gameplay.updateReadiness.mutate({ gameId, turn: 6, isReady: true })
    await expect(owner.client.gameplay.cancelOrder.mutate({ ...cancel, orderId: second.id })).rejects.toMatchErrorResponse(
      OrderErrorResponses.TURN_NOT_OPEN,
    )
    expect(await worker.processNextDueTurn()).toBe("processed")
    const next = await read({ gameId })
    expect(await readAcceptedOrders(owner.client, { gameId, turn: 7 }, "release")).toStrictEqual([])
    expect(
      next.warehouses.colonies.find((c) => c.planetId === target.id)?.items.filter((item) => item.ownerPlayerId === null),
    ).toStrictEqual(colony.items.filter((item) => item.ownerPlayerId !== null).map((item) => ({ ...item, ownerPlayerId: null })))
  })

  it("should meet PVR-0019 A visiting observer can inspect all warehouse items and histories in current vision. A planned release is private to the issuing player.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, visitorHome } = await establishMine(server, worker)
    const turn = await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: target.id } })
    const read = visitor.client.gameplay.getPlayerView.query
    const before = await read({ gameId }),
      colony = before.warehouses.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const a = colony.items.find((item) => item.ownerPlayerId !== null)
    Assert.isDefined(a)
    // Act & Assert
    await owner.client.gameplay.submitOrder.mutate({ gameId, turn, payload: { type: "release", planetId: target.id, itemIds: [a.id] } })
    expect(await read({ gameId })).toStrictEqual(before)
    await advanceTestTurn(gameId, turn, [owner, visitor], worker)
    const visible = (await read({ gameId })).warehouses.colonies.find((c) => c.planetId === target.id)
    expect(visible?.items.filter((item) => item.ownerPlayerId === null)).toStrictEqual([{ ...a, ownerPlayerId: null }])
    expect(visible?.items.filter((item) => item.ownerPlayerId !== null)).toStrictEqual(
      expect.arrayContaining(colony.items.filter((item) => item.ownerPlayerId !== null).slice(1)),
    )
    await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: visitorHome.id } })
    const memory = await read({ gameId })
    expect(memory.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)?.observation).toBe("remembered")
    expect(memory.warehouses.colonies.map((c) => c.planetId)).not.toContain(target.id)
    for (const item of colony.items.filter((item) => item.ownerPlayerId !== null)) {
      expect(JSON.stringify(memory)).not.toContain(item.id)
    }
  })
})
