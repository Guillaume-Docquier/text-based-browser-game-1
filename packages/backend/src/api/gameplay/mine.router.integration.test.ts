import { Assert } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { establishMine } from "#testing/establishMine.ts"
import { readPrivatePlanningState } from "#testing/readPrivatePlanningState.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { SetMineOutputErrorResponses } from "./setMineOutput.error.ts"

describe("mine output and warehouses", () => {
  it("should meet MINE-0001 During planning a mine owner can set future output to owner or public without using an action. Owner is the default. The setting persists across turns and existing items keep their owner.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, mine, target, center } = await establishMine(server, worker)
    const read = owner.client.gameplay.getPlayerView.query
    const change = owner.client.gameplay.setMineOutput.mutate
    const setting = { gameId, mineId: mine.id, turn: 5, output: "public" as const }
    const initial = await read({ gameId })

    expect((await readPrivatePlanningState(owner.client, { gameId, turn: 5 })).settings.mineOutputs).toStrictEqual([
      { mineId: mine.id, output: "owner" },
    ])
    expect(initial.warehouses.colonies.find((p) => p.planetId === target.id)).toMatchObject({ items: [] })
    // Act & Assert
    await owner.client.gameplay.updateReadiness.mutate({ gameId, turn: 5, isReady: true })
    await change(setting)
    await owner.client.gameplay.submitOrder.mutate({
      gameId,
      turn: 5,
      payload: { type: "construction", buildingId: center.id, buildingType: "MINE", site: 2 },
    })
    await visitor.client.gameplay.updateReadiness.mutate({ gameId, turn: 5, isReady: true })
    await expect(change({ ...setting, output: "owner" })).rejects.toMatchErrorResponse(SetMineOutputErrorResponses.TURN_NOT_OPEN)
    expect(await worker.processNextDueTurn()).toBe("processed")
    const next = await read({ gameId })
    const first = next.warehouses.colonies.find((p) => p.planetId === target.id)
    Assert.isDefined(first)
    expect(first.items.filter((item) => item.ownerPlayerId === null)).toHaveLength(2)
    expect(first.items.filter((item) => item.ownerPlayerId !== null)).toStrictEqual([])
    expect((await readPrivatePlanningState(owner.client, { gameId, turn: 6 })).settings.mineOutputs).toContainEqual({
      mineId: mine.id,
      output: "public",
    })
    await change({ ...setting, turn: 6, output: "owner" })
    await advanceTestTurn(gameId, 6, [owner, visitor], worker)
    const result = await read({ gameId })
    const warehouse = result.warehouses.colonies.find((p) => p.planetId === target.id)
    expect(warehouse?.items.filter((item) => item.ownerPlayerId === null)).toStrictEqual(
      first.items.filter((item) => item.ownerPlayerId === null),
    )
    expect(warehouse?.items.filter((item) => item.ownerPlayerId !== null)).toHaveLength(4)
    expect(result.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)?.remainingMetalDeposit).toBe(13)
  })

  it("should meet PVR-0017 Current vision shows each warehouse item, its owner and its history. Outside current vision players retain no warehouse inventory. Sun deliveries remain public.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, mine, target, visitorHome } = await establishMine(server, worker)
    await advanceTestTurn(gameId, 5, [owner, visitor], worker)
    await owner.client.gameplay.setMineOutput.mutate({ gameId, turn: 6, mineId: mine.id, output: "public" })
    // Act
    await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: target.id } })
    const inRange = await visitor.client.gameplay.getPlayerView.query({ gameId })
    const arrived = inRange.warehouses.colonies.find((p) => p.planetId === target.id)
    Assert.isDefined(arrived)
    await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: visitorHome.id } })
    const outside = await visitor.client.gameplay.getPlayerView.query({ gameId })
    // Assert
    expect(arrived.items.filter((item) => item.ownerPlayerId !== null)).toHaveLength(2)
    expect(arrived.items.filter((item) => item.ownerPlayerId === null).length).toBeGreaterThan(0)
    for (const item of arrived.items) {
      expect(item).toMatchObject({ producerPlayerId: owner.account.id, originPlanetId: target.id, originSite: 1, mass: 1, type: "METAL" })
      expect(JSON.stringify(outside)).not.toContain(item.id)
    }
    expect(outside.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === target.id)?.observation).toBe("remembered")
    expect(outside.warehouses.colonies.map((p) => p.planetId)).not.toContain(target.id)
    expect(outside.warehouses.sun).toStrictEqual({ items: [] })
  })

  it("should meet PVR-0018 When a mine is visible or remembered by another player, that player can identify the mine and its site but cannot read its selected output setting. Only its owner can inspect or change that setting.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, mine, target, visitorHome } = await establishMine(server, worker)
    await owner.client.gameplay.setMineOutput.mutate({ gameId, turn: 5, mineId: mine.id, output: "public" })
    // Act & Assert
    const turn = await flyTo({ owner: visitor, players: [owner, visitor], gameId, worker, destination: { kind: "planet", id: target.id } })
    const visible = await visitor.client.gameplay.getPlayerView.query({ gameId })
    expect(visible.buildings.find((b) => b.id === mine.id)).toStrictEqual({ id: mine.id, site: 1, type: "MINE", planetId: target.id })
    expect((await readPrivatePlanningState(visitor.client, { gameId, turn })).settings.mineOutputs).toStrictEqual([])
    await expect(
      visitor.client.gameplay.setMineOutput.mutate({ gameId, turn, mineId: mine.id, output: "owner" }),
    ).rejects.toMatchErrorResponse(SetMineOutputErrorResponses.MINE_UNAVAILABLE)
    const returnTurn = await flyTo({
      owner: visitor,
      players: [owner, visitor],
      gameId,
      worker,
      destination: { kind: "planet", id: visitorHome.id },
    })
    const remembered = await visitor.client.gameplay.getPlayerView.query({ gameId })
    expect(remembered.buildings.find((b) => b.id === mine.id)).toStrictEqual(visible.buildings.find((b) => b.id === mine.id))
    expect((await readPrivatePlanningState(visitor.client, { gameId, turn: returnTurn })).settings.mineOutputs).toStrictEqual([])
    expect((await readPrivatePlanningState(owner.client, { gameId, turn: returnTurn })).settings.mineOutputs).toStrictEqual([
      { mineId: mine.id, output: "public" },
    ])
  })
})
