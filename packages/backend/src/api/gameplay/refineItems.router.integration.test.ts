import { Assert } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { ItemId } from "shared/domain/world/Item.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { establishMine } from "#testing/establishMine.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import type { TurnProcessor } from "#turn-processing/TurnProcessor.ts"
import { LoadItemsErrorResponses } from "./loadItems.error.ts"
import type { PlayerView } from "./PlayerView.ts"
import { RefineItemsErrorResponses } from "./refineItems.error.ts"
import { ReleaseItemsErrorResponses } from "./releaseItems.error.ts"
// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer authenticated clients and match-scoped inventory from the real game.
async function prepare(server: ApiServer, worker: TurnProcessor) {
  const { owner, visitor, gameId, target } = await establishMine(server, worker),
    players = [owner, visitor]
  for (const [turn, site] of [
    [5, 2],
    [6, 3],
  ] as const) {
    await owner.client.gameplay.construction.mutate({ gameId, turn, action: "submit", planetId: target.id, site, type: "REFINERY" })
    await advanceTestTurn(gameId, turn, players, worker)
  }
  const dest = { kind: "planet" as const, id: target.id }
  const arrival = await flyTo({ owner, players, worker, gameId, destination: dest })
  await advanceTestTurn(gameId, arrival, players, worker)
  const read = owner.client.gameplay.getPlayerView.query,
    view = await read({ gameId })
  const colony = view.warehouses.colonies.find((p) => p.planetId === target.id)
  Assert.isDefined(colony)
  const [a, b] = view.buildings.filter((i) => i.type === "REFINERY").toSorted((x, y) => x.site - y.site)
  Assert.isDefined(a)
  Assert.isDefined(b)
  const ship = view.ships.find((s) => s.ownerPlayerId === view.player.id && s.planetId === target.id)
  Assert.isDefined(ship)
  const ids = colony.items.filter((item) => item.ownerPlayerId !== null).map((i) => i.id)
  expect(ids.length).toBeGreaterThanOrEqual(8)
  Assert.isTrue(view.turn !== null)
  const common = { action: "submit" as const, gameId, turn: view.turn, planetId: target.id }
  const first = { ...common, refineryId: a.id, itemIds: ids.slice(0, 4) },
    second = { ...common, refineryId: b.id, itemIds: ids.slice(4, 8) }
  return {
    owner,
    visitor,
    players,
    read,
    view,
    gameId,
    target,
    ship,
    first,
    second,
    common,
    ids,
    submit: owner.client.gameplay.refineItems.mutate,
    colony,
  }
}
describe("refinement", () => {
  it("should meet REF-0001 A refinery owner chooses distinct metals they own in its warehouse at turn start. The recipe sets the required count. The private order records the refinery, inputs and output ownership. The output defaults to the owner and may be public.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { visitor, view, common, gameId, first, submit, read } = await prepare(server, worker)
    // Act & Assert
    await expect(visitor.client.gameplay.refineItems.mutate(first)).rejects.toMatchErrorResponse(
      RefineItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(submit({ ...first, itemIds: Array(4).fill(first.itemIds[0]) })).rejects.toMatchErrorResponse(
      RefineItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(submit({ ...first, itemIds: first.itemIds.slice(1) })).rejects.toMatchErrorResponse(
      RefineItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await submit(first)
    expect((await read({ gameId })).refineOrders).toStrictEqual([
      { id: expect.any(String), refineryId: first.refineryId, planetId: common.planetId, output: "owner", itemIds: first.itemIds },
    ])
    expect((await read({ gameId })).player.creditBalanceExact).toBe(view.player.creditBalanceExact)
    expect((await visitor.client.gameplay.getPlayerView.query({ gameId })).refineOrders).toStrictEqual([])
  })

  it("should meet REF-0002 When an item is reserved for release, loading or another refinery by that owner, reject a conflicting refinement without altering existing plans. Independent refineries can each refine four disjoint inputs in the same turn.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, players, gameId, common, first, second, ship, submit, read } = await prepare(server, worker)
    const [one] = first.itemIds
    Assert.isDefined(one)
    // Act & Assert
    await owner.client.gameplay.releaseItems.mutate({ ...common, itemIds: [one] })
    await expect(submit(first)).rejects.toMatchErrorResponse(RefineItemsErrorResponses.SELECTION_UNAVAILABLE)
    const [release] = (await read({ gameId })).releaseOrders
    Assert.isDefined(release)
    await owner.client.gameplay.releaseItems.mutate({ ...common, action: "cancel", orderId: release.id })
    await owner.client.gameplay.loadItems.mutate({ ...common, shipId: ship.id, itemIds: [one] })
    await expect(submit(first)).rejects.toMatchErrorResponse(RefineItemsErrorResponses.SELECTION_UNAVAILABLE)
    const [load] = (await read({ gameId })).loadOrders
    Assert.isDefined(load)
    await owner.client.gameplay.loadItems.mutate({ ...common, action: "cancel", orderId: load.id })
    await submit(first)
    await expect(owner.client.gameplay.releaseItems.mutate({ ...common, itemIds: [one] })).rejects.toMatchErrorResponse(
      ReleaseItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(owner.client.gameplay.loadItems.mutate({ ...common, shipId: ship.id, itemIds: [one] })).rejects.toMatchErrorResponse(
      LoadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(submit({ ...second, itemIds: first.itemIds })).rejects.toMatchErrorResponse(
      RefineItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(submit({ ...second, refineryId: first.refineryId })).rejects.toMatchErrorResponse(
      RefineItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await submit({ ...second, output: "public" })
    await advanceTestTurn(gameId, common.turn, players, worker)
    const warehouse = (await read({ gameId })).warehouses.colonies.find((p) => p.planetId === common.planetId)
    Assert.isDefined(warehouse)
    expect(
      warehouse.items
        .filter((item) => item.ownerPlayerId !== null)
        .filter((i) => i.type === "ALLOY")
        .map((i) => i.components.map((m) => m.id)),
    ).toStrictEqual([first.itemIds])
    expect(
      warehouse.items
        .filter((item) => item.ownerPlayerId === null)
        .filter((i) => i.type === "ALLOY")
        .map((i) => i.components.map((m) => m.id)),
    ).toStrictEqual([second.itemIds])
    expect(warehouse.items.filter((i) => [...first.itemIds, ...second.itemIds].includes(i.id))).toStrictEqual([])
  })

  it("should meet REF-0003 Canceling a refinement frees the refinery and its selected metals immediately. The metals retain their warehouse location and owner.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, common, first, second, submit, read, colony } = await prepare(server, worker)
    await submit(first)
    await submit(second)
    const order = (await read({ gameId })).refineOrders.find((o) => o.refineryId === first.refineryId)
    Assert.isDefined(order)
    const cancel = { gameId, turn: common.turn, action: "cancel" as const, orderId: order.id }
    // Act & Assert
    await owner.client.gameplay.updateReadiness.mutate({ ...common, isReady: true })
    await expect(visitor.client.gameplay.refineItems.mutate(cancel)).rejects.toMatchErrorResponse(RefineItemsErrorResponses.ORDER_NOT_FOUND)
    await submit(cancel)
    const view = await read({ gameId })
    expect(view.warehouses.colonies.find((p) => p.planetId === common.planetId)).toStrictEqual(colony)
    expect(view.refineOrders.map((o) => o.refineryId)).toStrictEqual([second.refineryId])
    await submit({ ...first, output: "public" })
  })

  it("should meet PVR-0021 When a visible alloy is inspected, it records the refinery owner and exactly four source components. Each component retains its own identity, producer and haul history at refinement. The alloy occupies one cargo slot, has mass one, and begins its own haul history at zero.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { players, owner, visitor, gameId, common, first, ship, submit, read, colony } = await prepare(server, worker)
    const [one] = first.itemIds
    Assert.isDefined(one)
    const destination = { kind: "planet" as const, id: common.planetId }
    const station = (await read({ gameId })).galaxy.systems.find((s) => s.planets.some((p) => p.id === common.planetId))?.star
    Assert.isDefined(station)
    const localStar = { kind: "star" as const, id: station.id }
    // Act & Assert
    await owner.client.gameplay.releaseItems.mutate({ ...common, itemIds: [one] })
    let turn = await flyTo({ worker, gameId, players, owner: visitor, destination })
    const guest = (await read({ gameId })).ships
      .filter((s) => s.planetId === common.planetId)
      .find((s) => s.ownerPlayerId !== ship.ownerPlayerId)
    Assert.isDefined(guest)
    await visitor.client.gameplay.loadItems.mutate({ ...common, turn, shipId: guest.id, itemIds: [one] })
    await advanceTestTurn(gameId, turn, players, worker)
    await flyTo({ worker, gameId, players, owner: visitor, destination: localStar })
    turn = await flyTo({ worker, gameId, players, owner: visitor, destination })
    const source = (await read({ gameId })).ships.find((s) => s.id === guest.id)?.cargo[0]
    Assert.isDefined(source)
    expect(source.haulHistory.map((l) => l.playerId)).toStrictEqual([guest.ownerPlayerId, guest.ownerPlayerId])
    await visitor.client.gameplay.unloadItems.mutate({ ...common, turn, shipId: guest.id, destination, itemIds: [one], output: "owner" })
    await expect(submit({ ...first, turn })).rejects.toMatchErrorResponse(RefineItemsErrorResponses.SELECTION_UNAVAILABLE)
    await advanceTestTurn(gameId, turn++, players, worker)
    await submit({ ...first, turn, output: "public" })
    await advanceTestTurn(gameId, turn++, players, worker)
    const alloy = (await read({ gameId })).warehouses.colonies
      .find((p) => p.planetId === common.planetId)
      ?.items.filter((item) => item.ownerPlayerId === null)
      .find((i) => i.type === "ALLOY")
    Assert.isDefined(alloy)
    expect(alloy.components).toStrictEqual(
      [source, ...colony.items.filter((item) => item.ownerPlayerId !== null).slice(1, 4)].map(
        ({ location: _location, ownerPlayerId: _owner, ...provenance }) => provenance,
      ),
    )
    expect(alloy.refinerPlayerId).toBe(ship.ownerPlayerId)
    expect(alloy.mass).toBe(1)
    expect(alloy.haulHistory).toStrictEqual([])
    await expect(owner.client.gameplay.releaseItems.mutate({ ...common, turn, itemIds: [one] })).rejects.toMatchErrorResponse(
      ReleaseItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await expect(owner.client.gameplay.loadItems.mutate({ ...common, turn, shipId: ship.id, itemIds: [one] })).rejects.toMatchErrorResponse(
      LoadItemsErrorResponses.SELECTION_UNAVAILABLE,
    )
    await owner.client.gameplay.loadItems.mutate({ ...common, shipId: ship.id, itemIds: [alloy.id], turn })
    await advanceTestTurn(gameId, turn++, players, worker)
    const loaded = (await read({ gameId })).ships.find((s) => s.id === ship.id)
    expect(loaded?.cargo).toStrictEqual([{ ...alloy, ownerPlayerId: ship.ownerPlayerId, location: { kind: "cargo", shipId: ship.id } }])
    expect(loaded?.currentSpeed).toBe(Math.sqrt(64 / 5))
    const arrived = await flyTo({ worker, gameId, players, owner, destination: localStar })
    const carried = (await visitor.client.gameplay.getPlayerView.query({ gameId })).ships.find((s) => s.id === ship.id)?.cargo[0]
    Assert.isDefined(carried)
    Assert.isTrue(carried.type === "ALLOY")
    expect(carried.components).toStrictEqual(alloy.components)
    expect(carried.haulHistory).toStrictEqual([
      { turn: arrived - 1, playerId: ship.ownerPlayerId, distance: source.haulHistory[0]?.distance },
    ])
  }, 45000)

  it("should meet PVR-0025 When several alloys reach the Sun, update the public score once per alloy, including finishing-turn overshoot, and preserve each alloy’s inspectable refinery attribution.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, players, gameId, target, view, first, second, submit } = await prepare(server, worker)
    await submit({ ...first, output: "public" })
    await submit({ ...second, output: "public" })
    const route = { gameId, players, worker, owner: visitor }
    let turn = await flyTo({ ...route, destination: { kind: "planet", id: target.id } })
    const staged = await visitor.client.gameplay.getPlayerView.query({ gameId })
    const products = staged.warehouses.colonies
      .find((p) => p.planetId === target.id)
      ?.items.filter((item) => item.ownerPlayerId === null)
      .filter((item) => item.type === "ALLOY")
    const hauler = staged.ships.find((ship) => ship.ownerPlayerId === staged.player.id)
    Assert.isDefined(products)
    Assert.isDefined(hauler)
    expect(hauler.planetId).toBe(target.id)
    expect(products).toHaveLength(2)
    expect(staged.scores[view.player.id]?.refining).toBe(0)
    expect(staged.scores[hauler.ownerPlayerId]?.refining).toBe(0)
    const itemIds = products.map((item) => item.id)
    await visitor.client.gameplay.loadItems.mutate({ action: "submit", gameId, turn, shipId: hauler.id, planetId: target.id, itemIds })
    await advanceTestTurn(gameId, turn++, players, worker)
    const destination = { kind: "star" as const, id: SUN_ID }
    turn = await flyTo({ ...route, destination })
    // Act
    await visitor.client.gameplay.unloadItems.mutate({
      action: "submit",
      gameId,
      turn,
      shipId: hauler.id,
      destination,
      output: "public",
      itemIds,
    })
    expect((await owner.client.gameplay.getPlayerView.query({ gameId })).scores[view.player.id]?.refining).toBe(0)
    await advanceTestTurn(gameId, turn, players, worker)
    // Assert
    for (const participant of players) {
      const settled = await participant.client.gameplay.getPlayerView.query({ gameId })
      expectDeliveredAlloys(settled, { refiner: view.player.id, hauler: hauler.ownerPlayerId, itemIds, turn })
    }
    await advanceTestTurn(gameId, turn + 1, players, worker)
    expect((await visitor.client.gameplay.getPlayerView.query({ gameId })).scores[view.player.id]?.refining).toBe(4)
  })
})

function expectDeliveredAlloys(
  settled: PlayerView,
  { refiner, hauler, itemIds, turn }: { refiner: PlayerId; hauler: PlayerId; itemIds: ItemId[]; turn: number },
): void {
  expect(settled.scores[refiner]?.refining).toBe(4)
  expect(settled.scores[hauler]?.refining).toBe(0)
  expect(settled.warehouses.sun.items.map((item) => item.id).sort()).toStrictEqual([...itemIds].sort())
  for (const item of settled.warehouses.sun.items) {
    expect(item).toMatchObject({ type: "ALLOY", refinerPlayerId: refiner, delivery: { turn, playerId: hauler } })
  }
}
