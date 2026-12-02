import { Assert } from "@guillaume-docquier/tools-ts"
import { ItemIdSchema } from "shared/domain/world/Item.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { establishMine } from "#testing/establishMine.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { ReleaseItemsErrorResponses } from "./releaseItems.error.ts"
describe("stockpile releases", () => {
  it("should meet REL-0001 When a player owns the colony at turn start, they can select specific items already in its private drop-off pile to release to public pickup. A visitor cannot transfer between piles, and direct transfer is one way only.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, mine } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    await owner.client.gameplay.setMineOutput.mutate({ gameId, turn: 6, mineId: mine.id, pile: "PICKUP" })
    await advanceTestTurn(gameId, 6, [owner, visitor], worker)
    const read = owner.client.gameplay.getPlayerView.query
    const view = await read({ gameId }),
      colony = view.stockpiles.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a, b] = colony.dropOff,
      [pickup] = colony.pickup
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(pickup)
    const common = { action: "submit" as const, gameId, turn: 7, planetId: target.id }
    const submit = owner.client.gameplay.releaseItems.mutate
    // Act & Assert
    await expect(visitor.client.gameplay.releaseItems.mutate({ ...common, itemIds: [a.id] })).rejects.toMatchErrorResponse(
      ReleaseItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    for (const bad of [pickup.id, ItemIdSchema.parse("missing"), a.id]) {
      await expect(submit({ ...common, itemIds: [a.id, bad] })).rejects.toMatchErrorResponse(
        ReleaseItemsErrorResponses.SELECTION_UNAVAILABLE,
      )
    }
    expect((await read({ gameId })).releaseOrders).toStrictEqual([])
    await submit({ ...common, itemIds: [a.id] })
    await advanceTestTurn(gameId, 7, [owner, visitor], worker)
    const after = (await read({ gameId })).stockpiles.colonies.find((c) => c.planetId === target.id)
    expect(after?.dropOff).toStrictEqual([b])
    expect(after?.pickup).toContainEqual(a)
  })

  it("should meet REL-0002 When an owner plans a release, the private preview identifies the source colony, the exact selected items and the pickup destination. Already committed items cannot be selected for a second order.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    await advanceTestTurn(gameId, 6, [owner, visitor], worker)
    const read = owner.client.gameplay.getPlayerView.query
    const view = await read({ gameId }),
      colony = view.stockpiles.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a, b, c, d] = colony.dropOff
    Assert.isDefined(a)
    Assert.isDefined(b)
    Assert.isDefined(c)
    Assert.isDefined(d)
    const submit = owner.client.gameplay.releaseItems.mutate,
      common = { action: "submit" as const, gameId, turn: 7, planetId: target.id }
    // Act
    await submit({ ...common, itemIds: [c.id, a.id] })
    await expect(submit({ ...common, itemIds: [b.id, c.id] })).rejects.toMatchErrorResponse(
      ReleaseItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await submit({ ...common, itemIds: [b.id, d.id] })
    const after = await read({ gameId })
    // Assert
    expect(after.releaseOrders).toHaveLength(2)
    for (const ids of [
      [c.id, a.id],
      [b.id, d.id],
    ]) {
      expect(after.releaseOrders).toContainEqual({ id: expect.any(String), planetId: target.id, itemIds: ids.sort() })
    }
    expect(after.stockpiles).toStrictEqual(view.stockpiles)
    expect(after.availableCredits).toBe(view.availableCredits)
  })

  it("should meet REL-0003 When an owner cancels an open release, remove only that order and its preview, release its item commitments immediately and leave those items in their source pile unless assigned to another order.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    const read = owner.client.gameplay.getPlayerView.query
    const view = await read({ gameId }),
      colony = view.stockpiles.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a, b] = colony.dropOff
    Assert.isDefined(a)
    Assert.isDefined(b)
    const mutate = owner.client.gameplay.releaseItems.mutate,
      common = { action: "submit" as const, gameId, turn: 6, planetId: target.id }
    await mutate({ ...common, itemIds: [a.id] })
    await mutate({ ...common, itemIds: [b.id] })
    const orders = (await read({ gameId })).releaseOrders
    const first = orders.find((o) => o.itemIds.includes(a.id)),
      second = orders.find((o) => o.itemIds.includes(b.id))
    Assert.isDefined(first)
    Assert.isDefined(second)
    // Act & Assert
    await owner.client.gameplay.updateReadiness.mutate({ gameId, turn: 6, isReady: true })
    const cancel = { action: "cancel" as const, gameId, turn: 6, orderId: first.id }
    await expect(visitor.client.gameplay.releaseItems.mutate(cancel)).rejects.toMatchErrorResponse(
      ReleaseItemsErrorResponses.ORDER_NOT_FOUND,
    )
    await mutate(cancel)
    const after = await read({ gameId })
    expect(after.releaseOrders).toStrictEqual([second])
    expect(after.stockpiles).toStrictEqual(view.stockpiles)
    await mutate({ ...common, itemIds: [a.id] })
    await visitor.client.gameplay.updateReadiness.mutate({ gameId, turn: 6, isReady: true })
    await expect(mutate({ ...cancel, orderId: second.id })).rejects.toMatchErrorResponse(ReleaseItemsErrorResponses.TURN_NOT_OPEN)
    expect(await worker.processNextDueTurn()).toBe("processed")
    const next = await read({ gameId })
    expect(next.releaseOrders).toStrictEqual([])
    expect(next.stockpiles.colonies.find((c) => c.planetId === target.id)?.pickup).toStrictEqual(colony.dropOff)
  })

  it("should meet PVR-0019 When another player observes the colony, current vision permits inspection of both piles and their histories. The owner’s planned release is private and pile contents have no memory outside current vision.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, visitorHome } = await establishMine(server, worker)
    const turn = await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: target.id } })
    const read = visitor.client.gameplay.getPlayerView.query
    const before = await read({ gameId }),
      colony = before.stockpiles.colonies.find((c) => c.planetId === target.id)
    Assert.isDefined(colony)
    const [a] = colony.dropOff
    Assert.isDefined(a)
    // Act & Assert
    await owner.client.gameplay.releaseItems.mutate({ action: "submit", gameId, turn, planetId: target.id, itemIds: [a.id] })
    expect(await read({ gameId })).toStrictEqual(before)
    await advanceTestTurn(gameId, turn, [owner, visitor], worker)
    const visible = (await read({ gameId })).stockpiles.colonies.find((c) => c.planetId === target.id)
    expect(visible?.pickup).toStrictEqual([a])
    expect(visible?.dropOff).toStrictEqual(expect.arrayContaining(colony.dropOff.slice(1)))
    await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: visitorHome.id } })
    const memory = await read({ gameId })
    expect(memory.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)?.observation).toBe("remembered")
    expect(memory.stockpiles.colonies.map((c) => c.planetId)).not.toContain(target.id)
    for (const item of colony.dropOff) {
      expect(JSON.stringify(memory)).not.toContain(item.id)
    }
  })
})
