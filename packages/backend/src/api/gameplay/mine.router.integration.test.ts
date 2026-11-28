import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import type { TurnProcessor } from "#turn-processing/TurnProcessor.ts"
import { SetMineOutputErrorResponses } from "./setMineOutput.error.ts"

describe("mine output and stockpiles", () => {
  it("should meet MINE-0001 When an owner changes a mine’s output setting during open planning, it takes no ship or building action. Private drop-off is the default; public pickup is the alternative. The saved setting applies to future batches until changed and never moves past output.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, mine, target } = await establishMine(server, worker)
    const read = owner.client.gameplay.getPlayerView.query
    const change = owner.client.gameplay.setMineOutput.mutate
    const setting = { gameId, mineId: mine.id, turn: 5, pile: "PICKUP" as const }
    const initial = await read({ gameId })
    expect(initial.mineOutputs).toStrictEqual([{ mineId: mine.id, pile: "DROP_OFF" }])
    expect(initial.stockpiles.colonies.find((p) => p.planetId === target.id)).toMatchObject({ dropOff: [], pickup: [] })
    // Act & Assert
    await owner.client.gameplay.updateReadiness.mutate({ gameId, turn: 5, isReady: true })
    await change(setting)
    await owner.client.gameplay.construction.mutate({ gameId, turn: 5, action: "submit", planetId: target.id, type: "MINE", site: 2 })
    await visitor.client.gameplay.updateReadiness.mutate({ gameId, turn: 5, isReady: true })
    await expect(change({ ...setting, pile: "DROP_OFF" })).rejects.toMatchErrorResponse(SetMineOutputErrorResponses.TURN_NOT_OPEN)
    expect(await worker.processNextDueTurn()).toBe("processed")
    const next = await read({ gameId })
    const first = next.stockpiles.colonies.find((p) => p.planetId === target.id)
    Assert.isDefined(first)
    expect(first.pickup).toHaveLength(2)
    expect(first.dropOff).toStrictEqual([])
    expect(next.mineOutputs).toContainEqual({ mineId: mine.id, pile: "PICKUP" })
    await change({ ...setting, turn: 6, pile: "DROP_OFF" })
    await advanceTestTurn(gameId, 6, [owner, visitor], worker)
    const result = await read({ gameId })
    const piles = result.stockpiles.colonies.find((p) => p.planetId === target.id)
    expect(piles?.pickup).toStrictEqual(first.pickup)
    expect(piles?.dropOff).toHaveLength(4)
    expect(result.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)?.remainingMetalDeposit).toBe(13)
  })

  it("should meet PVR-0017 When stockpiles and items are present, both colony piles and their individual item histories are inspectable in current vision, both are hidden with no memory outside current vision, and the Sun’s stockpile remains public.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, mine, target, visitorHome } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    await owner.client.gameplay.setMineOutput.mutate({ gameId, turn: 6, mineId: mine.id, pile: "PICKUP" })
    // Act
    await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: target.id } })
    const inRange = await visitor.client.gameplay.getPlayerView.query({ gameId })
    const arrived = inRange.stockpiles.colonies.find((p) => p.planetId === target.id)
    Assert.isDefined(arrived)
    await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: visitorHome.id } })
    const outside = await visitor.client.gameplay.getPlayerView.query({ gameId })
    // Assert
    expect(arrived.dropOff).toHaveLength(2)
    expect(arrived.pickup.length).toBeGreaterThan(0)
    for (const item of [...arrived.dropOff, ...arrived.pickup]) {
      expect(item).toMatchObject({ producerPlayerId: owner.account.id, originPlanetId: target.id, originSite: 1, mass: 1, type: "METAL" })
      expect(JSON.stringify(outside)).not.toContain(item.id)
    }
    expect(outside.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)?.observation).toBe("remembered")
    expect(outside.stockpiles.colonies.map((p) => p.planetId)).not.toContain(target.id)
    expect(outside.stockpiles.sun).toStrictEqual({ dropOff: [] })
  })

  it("should meet PVR-0018 When a mine is visible or remembered by another player, that player can identify the mine and its site but cannot read its selected output setting. Only its owner can inspect or change that setting.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, mine, target, visitorHome } = await establishMine(server, worker)
    await owner.client.gameplay.setMineOutput.mutate({ gameId, turn: 5, mineId: mine.id, pile: "PICKUP" })
    // Act & Assert
    const turn = await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: target.id } })
    const visible = await visitor.client.gameplay.getPlayerView.query({ gameId })
    expect(visible.buildings.find((b) => b.id === mine.id)).toStrictEqual({ id: mine.id, site: 1, type: "MINE", planetId: target.id })
    expect(visible.mineOutputs).toStrictEqual([])
    await expect(
      visitor.client.gameplay.setMineOutput.mutate({ gameId, turn, mineId: mine.id, pile: "DROP_OFF" }),
    ).rejects.toMatchErrorResponse(SetMineOutputErrorResponses.MINE_UNAVAILABLE)
    await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: visitorHome.id } })
    const remembered = await visitor.client.gameplay.getPlayerView.query({ gameId })
    expect(remembered.buildings.find((b) => b.id === mine.id)).toStrictEqual(visible.buildings.find((b) => b.id === mine.id))
    expect(remembered.mineOutputs).toStrictEqual([])
    expect((await owner.client.gameplay.getPlayerView.query({ gameId })).mineOutputs).toStrictEqual([{ mineId: mine.id, pile: "PICKUP" }])
  })
})
// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer authenticated clients and entity IDs from the live match.
async function establishMine(server: ApiServer, worker: TurnProcessor) {
  const alice = await server.createClient({ authenticated: true }),
    bob = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await alice.client.games.create.mutate({
    configuration: createGameConfigurationStub({ mapGenerationSeed: 2, nbSeats: 2 }),
  })
  await bob.client.games.join.mutate({ gameId })
  await alice.client.games.startGame.mutate({ gameId })
  const initial = await alice.client.gameplay.getPlayerView.query({ gameId })
  const home = initial.galaxy.systems.flatMap((s) => s.planets).find((p) => p.coordinates === "43:68:30")
  Assert.isDefined(home)
  const [owner, visitor] = home.ownerPlayerId === initial.player.id ? ([alice, bob] as const) : ([bob, alice] as const)
  const visitorState = await visitor.client.gameplay.getPlayerView.query({ gameId })
  const visitorHome = visitorState.galaxy.systems.flatMap((s) => s.planets).find((p) => p.ownerPlayerId === visitorState.player.id)
  Assert.isDefined(visitorHome)
  const state = await owner.client.gameplay.getPlayerView.query({ gameId })
  const target = state.galaxy.systems.flatMap((s) => s.planets).find((p) => p.coordinates === "43:69:40")
  const yard = state.buildings.find((b) => b.planetId === home.id && b.type === "SHIPYARD")
  Assert.isDefined(target)
  Assert.isDefined(yard)
  await owner.client.gameplay.shipbuild.mutate({ gameId, turn: 1, action: "submit", yardId: yard.id, type: "COLONY_SHIP" })
  await advanceTestTurn(gameId, 1, [owner, visitor], worker)
  const ship = (await owner.client.gameplay.getPlayerView.query({ gameId })).ships.find((s) => s.type === "COLONY_SHIP")
  Assert.isDefined(ship)
  await owner.client.gameplay.moveShip.mutate({
    gameId,
    turn: 2,
    action: "submit",
    shipId: ship.id,
    destination: { kind: "planet", id: target.id },
  })
  await advanceTestTurn(gameId, 2, [owner, visitor], worker)
  await owner.client.gameplay.claimPlanet.mutate({ gameId, turn: 3, action: "submit", shipId: ship.id, planetId: target.id })
  await advanceTestTurn(gameId, 3, [owner, visitor], worker)
  await owner.client.gameplay.construction.mutate({ gameId, turn: 4, action: "submit", type: "MINE", site: 1, planetId: target.id })
  await advanceTestTurn(gameId, 4, [owner, visitor], worker)
  const built = await owner.client.gameplay.getPlayerView.query({ gameId })
  const mine = built.buildings.find((b) => b.planetId === target.id && b.type === "MINE")
  Assert.isDefined(mine)
  return { owner, visitor, gameId, mine, target, visitorHome }
}
