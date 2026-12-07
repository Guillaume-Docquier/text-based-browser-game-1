import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { Item, ItemId, Metal } from "shared/domain/world/Item.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { establishMine } from "#testing/establishMine.ts"
import { loadTransports } from "#testing/loadTransports.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import type { PlayerView } from "./PlayerView.ts"
describe("Dyson swarm", () => {
  it.each([
    {
      name: "PVR-0028 When the swarm is completed, show each participant’s production, transport and refining points and total from all valid deliveries through the finishing turn.",
      order: ["owner", "guest"] as const,
    },
    {
      name: "SAVE-0001 When a turn resolves, apply every valid Sun unloading order and all production, transport and refining awards before deciding the shared outcome. Item processing order and submission time cannot change which deliveries count.",
      order: ["guest", "owner"] as const,
    },
    {
      name: "PVR-0022 When several Sun unloads resolve together, count every eligible item even if an earlier item crosses the target. Show the same total and target to every player and keep each delivered item inspectable.",
      order: ["owner", "guest"] as const,
    },
  ])(
    "should meet $name",
    async ({ order }) => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using server = new ApiServer(await createApiStub({ db }))
      const { turnProcessor: worker } = await createTurnProcessorStub({ db })
      const { owner, visitor, gameId, target } = await establishMine(server, worker)
      const players = [owner, visitor],
        route = { gameId, players, worker }
      const colony = { kind: "planet" as const, id: target.id },
        sun = { kind: "star" as const, id: SUN_ID },
        common = { gameId, action: "submit" as const }
      const read = owner.client.gameplay.getPlayerView.query
      await owner.client.gameplay.construction.mutate({ ...common, turn: 5, planetId: target.id, site: 2, type: "REFINERY" })
      await flyTo({ ...route, owner, destination: colony })
      let turn = await flyTo({ ...route, owner: visitor, destination: colony })
      const shipment = await refineForFinalShipment({ ...route, owner }, target.id, turn)
      const { local, guest, owned, alloy, metal } = shipment
      turn = shipment.turn
      await owner.client.gameplay.loadItems.mutate({ ...common, turn, planetId: target.id, shipId: local.id, itemIds: owned })
      await visitor.client.gameplay.loadItems.mutate({ ...common, turn, planetId: target.id, shipId: guest.id, itemIds: [alloy.id] })
      await advanceTestTurn(gameId, turn++, players, worker)
      turn = await flyTo({ ...route, owner, destination: sun })
      const staged = await read({ gameId })
      expect(staged.swarm).toStrictEqual({ progress: 0, target: 24 })
      expect(staged.scores).toStrictEqual({
        [local.ownerPlayerId]: { production: 0, refining: 0, transport: { numerator: "0", denominator: "1" } },
        [guest.ownerPlayerId]: { production: 0, refining: 0, transport: { numerator: "0", denominator: "1" } },
      })
      await owner.client.gameplay.unloadItems.mutate({
        ...common,
        turn,
        shipId: local.id,
        destination: sun,
        output: "public",
        itemIds: owned,
      })
      await advanceTestTurn(gameId, turn++, players, worker)
      await flyTo({ ...route, owner: visitor, destination: sun })
      turn = await flyTo({ ...route, owner, destination: colony })
      await owner.client.gameplay.loadItems.mutate({ ...common, turn, planetId: target.id, shipId: local.id, itemIds: [metal.id] })
      await advanceTestTurn(gameId, turn++, players, worker)
      turn = await flyTo({ ...route, owner, destination: sun })
      const last = { ...common, turn, destination: sun, output: "public" as const }
      // Act
      await visitor.client.gameplay.unloadItems.mutate({ ...last, shipId: guest.id, itemIds: [alloy.id] })
      const [planned] = (await visitor.client.gameplay.getPlayerView.query({ gameId })).unloadOrders
      Assert.isDefined(planned)
      await visitor.client.gameplay.unloadItems.mutate({ gameId, turn, action: "cancel", orderId: planned.id })
      const canceled = await read({ gameId })
      expect(canceled.swarm).toStrictEqual({ progress: 18, target: 24 })
      expect(canceled.scores[local.ownerPlayerId]?.refining).toBe(6)
      expect(canceled.scores[guest.ownerPlayerId]?.refining).toBe(0)
      const shipments = {
        guest: { client: visitor.client, shipId: guest.id, itemId: alloy.id },
        owner: { client: owner.client, shipId: local.id, itemId: metal.id },
      }
      for (const shipper of order) {
        const { client, shipId, itemId } = shipments[shipper]
        await client.gameplay.unloadItems.mutate({ ...last, shipId, itemIds: [itemId] })
      }
      expect((await read({ gameId })).swarm).toStrictEqual({ progress: 18, target: 24 })
      await advanceTestTurn(gameId, turn, players, worker)
      // Assert
      for (const player of players) {
        const view = await player.client.gameplay.getPlayerView.query({ gameId })
        expect(view.standings).toStrictEqual([
          { playerId: local.ownerPlayerId, rank: 1, total: { numerator: "44", denominator: "1" } },
          { playerId: guest.ownerPlayerId, rank: 2, total: { numerator: "6", denominator: "1" } },
        ])
        expect(view.ending).toStrictEqual({ outcome: "SUCCESS", turn })
        expect(view.turn).toBe(turn)
        expect(view.swarm).toStrictEqual({ progress: 25, target: 24 })
        expect(view.scores).toStrictEqual({
          [local.ownerPlayerId]: { production: 17, refining: 8, transport: { numerator: "19", denominator: "1" } },
          [guest.ownerPlayerId]: { production: 0, refining: 0, transport: { numerator: "6", denominator: "1" } },
        })
        expect(view.warehouses.sun.items.map((i) => i.id).sort()).toStrictEqual([...owned, alloy.id, metal.id].sort())
        expect(view.warehouses.sun.items.find((i) => i.id === alloy.id)).toMatchObject({
          components: alloy.components,
          delivery: { turn, playerId: guest.ownerPlayerId },
        })
      }
      expect(await worker.processNextDueTurn()).toBe("idle")
      await expect(owner.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })).rejects.toMatchObject({
        data: { code: "CONFLICT" },
      })
      await expect(
        visitor.client.gameplay.unloadItems.mutate({ gameId, turn, action: "cancel", orderId: planned.id }),
      ).rejects.toMatchObject({ data: { code: "CONFLICT" } })
      expect((await read({ gameId })).swarm).toStrictEqual({ progress: 25, target: 24 })
    },
    75000,
  )

  it("should meet PVR-0026 When a match ends, show the same settled outcome, progress and target to every participant, including a solo player. Keep the final game readable and reject further orders, cancellations, readiness changes and turn advancement.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const solo = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await solo.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await solo.client.games.startGame.mutate({ gameId })
    for (let turn = 1; turn < 100; turn++) {
      await advanceTestTurn(gameId, turn, [solo], worker)
    }
    const open = await solo.client.gameplay.getPlayerView.query({ gameId })
    // Act
    await advanceTestTurn(gameId, 100, [solo], worker)
    const final = await solo.client.gameplay.getPlayerView.query({ gameId })
    // Assert
    expect(open).toMatchObject({ turn: 100, ending: null, standings: null })
    expect(final).toMatchObject({ standings: null, turn: 100, ending: { outcome: "LOSS", turn: 100 }, swarm: { progress: 0, target: 12 } })
    expect(await solo.client.games.getDetails.query({ gameId })).toMatchObject({ canOpen: true, status: "ENDED" })
    for (const turn of [100, 101]) {
      await expect(solo.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })).rejects.toMatchObject({
        data: { code: "CONFLICT" },
      })
    }
    expect(await worker.processNextDueTurn()).toBe("idle")
    expect((await solo.client.gameplay.getPlayerView.query({ gameId })).ending).toStrictEqual(final.ending)
  }, 120000)

  it("should meet PVR-0023 When Sun deliveries resolve, update every participant’s public score for all delivered sources on that turn, including deliveries above target. Creation, refining and transfers elsewhere award no production points.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { gameId, owner, visitor, guestShip, homeShip, players, c, d } = await loadTransports(server, worker)
    const destination = { kind: "star" as const, id: SUN_ID }
    const turn = await flyTo({ owner: visitor, gameId, players, worker, destination })
    const zero = {
      [homeShip.ownerPlayerId]: { production: 0, refining: 0, transport: { numerator: "0", denominator: "1" } },
      [guestShip.ownerPlayerId]: { production: 0, refining: 0, transport: { numerator: "0", denominator: "1" } },
    }
    // Act & Assert
    await visitor.client.gameplay.unloadItems.mutate({
      action: "submit",
      gameId,
      turn,
      destination,
      shipId: guestShip.id,
      output: "public",
      itemIds: [c.id, d.id],
    })
    expect((await owner.client.gameplay.getPlayerView.query({ gameId })).scores).toStrictEqual(zero)
    await advanceTestTurn(gameId, turn, players, worker)
    const delivered = {
      [homeShip.ownerPlayerId]: { production: 2, refining: 0, transport: { numerator: "0", denominator: "1" } },
      [guestShip.ownerPlayerId]: { production: 0, refining: 0, transport: { numerator: "2", denominator: "1" } },
    }
    for (const client of players) {
      const view = await client.client.gameplay.getPlayerView.query({ gameId })
      expect(view.scores).toStrictEqual(delivered)
      expect(view.warehouses.sun.items.map((item) => item.id).sort()).toStrictEqual([c.id, d.id].sort())
    }
    await advanceTestTurn(gameId, turn + 1, players, worker)
    expect((await owner.client.gameplay.getPlayerView.query({ gameId })).scores).toStrictEqual(delivered)
  })

  it("should meet PVR-0024 When deliveries resolve, the public transport score includes every transport share from those items exactly once, including finishing-turn overshoot. Preserve fractional entitlements for later totals and ranking.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, target, view, homeShip, guestShip, a, c, players } = await loadTransports(server, worker)
    const ownStar = view.galaxy.systems.find((system) => system.planets.some((planet) => planet.id === target.id))
    Assert.isDefined(ownStar)
    const route = { gameId, players, worker }
    const colony = { kind: "planet" as const, id: target.id }
    await flyTo({ ...route, owner, destination: { kind: "star", id: ownStar.star.id } })
    let turn = await flyTo({ ...route, owner, destination: colony })
    await owner.client.gameplay.unloadItems.mutate({
      action: "submit",
      gameId,
      turn,
      shipId: homeShip.id,
      destination: colony,
      output: "public",
      itemIds: [a.id],
    })
    await advanceTestTurn(gameId, turn++, players, worker)
    await visitor.client.gameplay.loadItems.mutate({
      action: "submit",
      gameId,
      turn,
      shipId: guestShip.id,
      planetId: target.id,
      itemIds: [a.id],
    })
    await advanceTestTurn(gameId, turn++, players, worker)
    const sun = { kind: "star" as const, id: SUN_ID }
    turn = await flyTo({ ...route, owner: visitor, destination: sun })
    // Act
    await visitor.client.gameplay.unloadItems.mutate({
      action: "submit",
      gameId,
      turn,
      shipId: guestShip.id,
      destination: sun,
      output: "public",
      itemIds: [a.id, c.id],
    })
    await advanceTestTurn(gameId, turn, players, worker)
    // Assert
    const expected = {
      [homeShip.ownerPlayerId]: {
        production: 2,
        refining: 0,
        transport: { numerator: "1265000592784627", denominator: "10123465118188061927" },
      },
      [guestShip.ownerPlayerId]: {
        production: 0,
        refining: 0,
        transport: { numerator: "20245665235783339227", denominator: "10123465118188061927" },
      },
    }
    for (const participant of players) {
      expect((await participant.client.gameplay.getPlayerView.query({ gameId })).scores).toStrictEqual(expected)
    }
    await advanceTestTurn(gameId, turn + 1, players, worker)
    expect((await owner.client.gameplay.getPlayerView.query({ gameId })).scores).toStrictEqual(expected)
  }, 60_000)
})

async function refineForFinalShipment(
  { gameId, players, owner, worker }: Omit<Parameters<typeof flyTo>[0], "destination">,
  planetId: PlanetId,
  startTurn: number,
): Promise<{
  turn: number
  local: PlayerView["ships"][number]
  guest: PlayerView["ships"][number]
  owned: ItemId[]
  alloy: Extract<Item, { type: "ALLOY" }>
  metal: Metal
}> {
  const read = owner.client.gameplay.getPlayerView.query
  let turn = startTurn
  const initial = await read({ gameId })
  const refinery = initial.buildings.find((b) => b.type === "REFINERY")
  const local = initial.ships.find((s) => s.ownerPlayerId === initial.player.id),
    guest = initial.ships.find((s) => s.ownerPlayerId !== initial.player.id)
  Assert.isDefined(refinery)
  Assert.isDefined(local)
  Assert.isDefined(guest)
  const warehouse = async (): Promise<(typeof initial.warehouses.colonies)[number]> => {
    const found = (await read({ gameId })).warehouses.colonies.find((c) => c.planetId === planetId)
    Assert.isDefined(found)
    return found
  }
  for (const output of ["owner", "owner", "owner", "public"] as const) {
    let metals = (await warehouse()).items.filter((item) => item.ownerPlayerId !== null).filter((i) => i.type === "METAL")
    while (metals.length < 4) {
      await advanceTestTurn(gameId, turn++, players, worker)
      metals = (await warehouse()).items.filter((item) => item.ownerPlayerId !== null).filter((i) => i.type === "METAL")
      Assert.isTrue(turn < 40)
    }
    await owner.client.gameplay.refineItems.mutate({
      gameId,
      action: "submit",
      turn,
      refineryId: refinery.id,
      planetId,
      itemIds: metals.slice(0, 4).map((i) => i.id),
      output,
    })
    await advanceTestTurn(gameId, turn++, players, worker)
  }
  const made = await warehouse(),
    owned = made.items
      .filter((item) => item.ownerPlayerId !== null)
      .filter((i) => i.type === "ALLOY")
      .map((i) => i.id)
  const alloy = made.items.filter((item) => item.ownerPlayerId === null).find((i) => i.type === "ALLOY"),
    metal = made.items.filter((item) => item.ownerPlayerId !== null).find((i) => i.type === "METAL")
  Assert.isDefined(alloy)
  Assert.isDefined(metal)
  expect(owned).toHaveLength(3)
  return { turn, local, guest, owned, alloy, metal }
}
