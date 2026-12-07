import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { BuildingIdSchema } from "shared/domain/world/buildings/Building.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readAcceptedOrders } from "#testing/readAcceptedOrders.ts"
import { advanceTestTurn } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import type { TurnProcessor } from "#turn-processing/TurnProcessor.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"
import type { PlayerView } from "./PlayerView.ts"

describe("planet claims", () => {
  it("should meet CLAIM-0001 When a colony ship is already stationed at an unowned planet at turn start, its owner can spend that ship’s action on a claim. The private preview identifies the specific ship and planet; arrival during N first permits a claim on N+1.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const { alice, bob, gameId, ship, transport, target, read, submit, arrive } = await stageColonyShip(server, turnProcessor)
    const claim = alice.client.gameplay.submitOrder.mutate
    // Act & Assert
    await expect(claim({ ...submit, turn: 2 })).rejects.toMatchErrorResponse(OrderErrorResponses.CLAIM_UNAVAILABLE)
    const forged = { type: "colonization" as const, shipId: ship.id, planetId: target.id }
    await expect(claim({ gameId, turn: 2, payload: forged })).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
    await arrive()
    await expect(claim({ ...submit, payload: { ...submit.payload, shipId: transport.id } })).rejects.toMatchErrorResponse(
      OrderErrorResponses.CLAIM_UNAVAILABLE,
    )
    await expect(bob.client.gameplay.submitOrder.mutate(submit)).rejects.toMatchErrorResponse(OrderErrorResponses.CLAIM_UNAVAILABLE)
    const before = await read()
    const observer = await bob.client.gameplay.getPlayerView.query({ gameId })
    await claim(submit)
    expect((await readAcceptedOrders(alice.client, { gameId, turn: 3 }, "colonization")).map(({ payload }) => payload)).toStrictEqual([
      { type: "colonization", shipId: ship.id },
    ])
    expect(before.ships.find((s) => s.id === ship.id)?.planetId).toBe(target.id)
    expect((await read()).player.creditBalanceExact).toBe(before.player.creditBalanceExact)
    expect(await bob.client.gameplay.getPlayerView.query({ gameId })).toStrictEqual(observer)
    await expect(claim(submit)).rejects.toMatchErrorResponse(OrderErrorResponses.SHIP_RESERVED)
    await expect(
      alice.client.gameplay.submitOrder.mutate({
        gameId,
        turn: 3,
        payload: { type: "movement", shipId: ship.id, destination: { kind: "star", id: SUN_ID } },
      }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.SHIP_RESERVED)
  })

  it("should meet CLAIM-0002 When an owner cancels a pending claim before planning closes, remove the preview and that ship’s entry in the contest. It stays at the planet and can receive another order in the same turn.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const { alice, bob, gameId, ship, target, read, submit, arrive } = await stageColonyShip(server, turnProcessor)
    await arrive()
    await alice.client.gameplay.submitOrder.mutate(submit)
    const [order] = await readAcceptedOrders(alice.client, { gameId, turn: 3 }, "colonization")
    Assert.isDefined(order)
    const cancel = { gameId, turn: 3, orderId: order.id }
    // Act & Assert
    await expect(bob.client.gameplay.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(OrderErrorResponses.ORDER_NOT_FOUND)
    await alice.client.gameplay.updateReadiness.mutate({ gameId, turn: 3, isReady: true })
    await alice.client.gameplay.cancelOrder.mutate(cancel)
    const free = await read()
    expect(await readAcceptedOrders(alice.client, { gameId, turn: 3 }, "colonization")).toStrictEqual([])
    expect(free.ships.find((s) => s.id === ship.id)).toMatchObject({ planetId: target.id, trip: null })
    const move = alice.client.gameplay.submitOrder.mutate
    await move({ gameId, turn: 3, payload: { type: "movement", shipId: ship.id, destination: { kind: "star", id: SUN_ID } } })
    await expect(alice.client.gameplay.submitOrder.mutate(submit)).rejects.toMatchErrorResponse(OrderErrorResponses.SHIP_RESERVED)
    const [planned] = await readAcceptedOrders(alice.client, { gameId, turn: 3 }, "movement")
    Assert.isDefined(planned)
    await alice.client.gameplay.cancelOrder.mutate({ gameId, turn: 3, orderId: planned.id })
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 3, isReady: true })
    await expect(alice.client.gameplay.submitOrder.mutate(submit)).rejects.toMatchErrorResponse(OrderErrorResponses.TURN_NOT_OPEN)
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const settled = await read()
    expect(settled.ships.find((s) => s.id === ship.id)).toMatchObject({ planetId: target.id })
    expect(settled.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)?.ownerPlayerId).toBeNull()
  })

  it("should meet TR-0010 When a claim succeeds, assign the winner as the planet’s sole owner and place one command center on its center hex. Its owner can first use the command center during the following turn.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const { alice, bob, gameId, ship, target, read, submit, arrive } = await stageColonyShip(server, turnProcessor)
    await arrive()
    const before = await read()
    const missingCenter = BuildingIdSchema.parse(crypto.randomUUID())
    expect(before.buildings.filter((b) => b.planetId === target.id)).toStrictEqual([])
    const build = { type: "construction", buildingType: "TRADE_CENTER", site: 1 } as const
    await alice.client.gameplay.submitOrder.mutate(submit)
    // Act & Assert
    await expect(
      alice.client.gameplay.submitOrder.mutate({
        gameId,
        turn: 3,
        payload: { ...build, buildingId: missingCenter },
      }),
    ).rejects.toMatchErrorResponse(OrderErrorResponses.BUILDING_UNAVAILABLE)
    await advanceTestTurn(gameId, 3, [alice, bob], turnProcessor)
    const next = await read()
    expect(await readAcceptedOrders(alice.client, { gameId, turn: 4 }, "colonization")).toStrictEqual([])
    expect(next.ships.map((s) => s.id)).not.toContain(ship.id)
    expect(next.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)).toMatchObject({
      ownerPlayerId: next.player.id,
      observation: "current",
      metalProduction: target.metalProduction,
      remainingMetalDeposit: target.remainingMetalDeposit,
    })
    expect(next.buildings.filter((b) => b.planetId === target.id)).toStrictEqual([
      { planetId: target.id, id: expect.any(String), type: "COMMAND_CENTER", site: 0 },
    ])
    const center = next.buildings
      .filter((building) => building.planetId === target.id)
      .find((building) => building.type === "COMMAND_CENTER")
    Assert.isDefined(center)
    expect(next.player.creditBalance).toBeCloseTo(before.player.creditBalance + 10)
    await alice.client.gameplay.submitOrder.mutate({
      gameId,
      turn: 4,
      payload: { ...build, buildingId: center.id },
    })
    expect(await readAcceptedOrders(alice.client, { gameId, turn: 4 }, "construction")).toContainEqual(
      expect.objectContaining({ payload: { type: "construction", buildingId: center.id, site: 1, buildingType: "TRADE_CENTER" } }),
    )
  })

  it("should meet PVR-0016 When a player sees the resolved planet or ships, its new ownership, center and remaining ships follow the existing current-vision and planet-observation rules.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const { alice, bob, gameId, ship, target, read, submit, arrive } = await stageColonyShip(server, turnProcessor)
    await arrive()
    const before = await bob.client.gameplay.getPlayerView.query({ gameId })
    expect(before.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)?.observation).toBe("unknown")
    // Act
    await alice.client.gameplay.submitOrder.mutate(submit)
    await advanceTestTurn(gameId, 3, [alice, bob], turnProcessor)
    const mine = await read()
    const remote = await bob.client.gameplay.getPlayerView.query({ gameId })
    // Assert
    expect(mine.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)).toMatchObject({
      ownerPlayerId: mine.player.id,
      observation: "current",
    })
    expect(mine.buildings.find((b) => b.planetId === target.id)).toMatchObject({ type: "COMMAND_CENTER" })
    expect(mine.ships.map((s) => s.id)).not.toContain(ship.id)
    expect(remote.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)).toMatchObject({
      ownerPlayerId: null,
      observation: "unknown",
    })
    expect(remote.buildings.filter((b) => b.planetId === target.id)).toStrictEqual([])
    expect(remote.ships.map((s) => s.id)).not.toContain(ship.id)
  })
})

// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer authenticated clients and branded identifiers from the running match.
async function stageColonyShip(server: ApiServer, worker: TurnProcessor) {
  const alice = await server.createClient({ authenticated: true }),
    bob = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await alice.client.games.create.mutate({
    configuration: createGameConfigurationStub({ nbSeats: 2, mapGenerationSeed: 2 }),
  })
  await bob.client.games.join.mutate({ gameId })
  await alice.client.games.startGame.mutate({ gameId })
  const read = async (): Promise<PlayerView> => await alice.client.gameplay.getPlayerView.query({ gameId })
  const initial = await read()
  const home = initial.galaxy.systems.flatMap((s) => s.planets).find((p) => p.ownerPlayerId === initial.player.id)
  Assert.isDefined(home)
  const yard = initial.buildings.find((b) => b.type === "SHIPYARD" && b.planetId === home.id)
  const system = initial.galaxy.systems.find((s) => s.planets.some((p) => p.id === home.id))
  Assert.isDefined(yard)
  Assert.isDefined(system)
  const target = system.planets.find((p) => p.id !== home.id)
  const transport = initial.ships.find((s) => s.ownerPlayerId === initial.player.id)
  Assert.isDefined(target)
  Assert.isDefined(transport)
  await alice.client.gameplay.submitOrder.mutate({
    gameId,
    turn: 1,
    payload: { type: "shipbuilding", buildingId: yard.id, shipType: "COLONY_SHIP" },
  })
  await advanceTestTurn(gameId, 1, [alice, bob], worker)
  const ship = (await read()).ships.find((s) => s.type === "COLONY_SHIP")
  Assert.isDefined(ship)
  const submit = { gameId, turn: 3, payload: { type: "colonization" as const, shipId: ship.id } }
  const destination = { kind: "planet" as const, id: target.id }
  async function arrive(): Promise<void> {
    await alice.client.gameplay.submitOrder.mutate({
      gameId,
      turn: 2,
      payload: { type: "movement", shipId: submit.payload.shipId, destination },
    })
    await advanceTestTurn(gameId, 2, [alice, bob], worker)
  }
  return { alice, bob, gameId, ship, transport, target, read, submit, arrive }
}
