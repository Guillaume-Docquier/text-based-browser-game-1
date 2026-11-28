import { Assert } from "@guillaume-docquier/tools-ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { loadTransports } from "#testing/loadTransports.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"

describe("visible haul history", () => {
  it("should meet PVR-0020 When a player can inspect an item under the vision rules, they can inspect its own successive haulers and distances, the producer of a metal, or the refinery owner and four source metals of an alloy. Transferring the item between ship and pile preserves its identity and full history.", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { turnProcessor: worker } = await createTurnProcessorStub({ db })
    const { owner, visitor, gameId, players, target, homeShip, guestShip, c, d, turn: start } = await loadTransports(server, worker)
    const read = owner.client.gameplay.getPlayerView.query,
      other = visitor.client.gameplay.getPlayerView.query
    const source = { kind: "planet" as const, id: target.id },
      sun = { kind: "star" as const, id: SUN_ID }
    const common = { gameId, action: "submit" as const }
    // Act & Assert
    const nearby = (await read({ gameId })).galaxy.systems.find((s) => s.planets.some((p) => p.id === target.id))?.star
    Assert.isDefined(nearby)
    expect(c.haulHistory).toStrictEqual([])
    await flyTo({ gameId, players, worker, owner: visitor, destination: { kind: "star", id: nearby.id } })
    const back = await flyTo({ gameId, players, worker, owner: visitor, destination: source })
    const carried = (await read({ gameId })).ships.find((s) => s.id === guestShip.id)?.cargo.find((i) => i.id === c.id)
    Assert.isDefined(carried)
    expect(carried.haulHistory.map((leg) => leg.turn)).toStrictEqual(Array.from({ length: back - start }, (_, i) => i + start))
    for (const leg of carried.haulHistory) {
      expect(leg.playerId).toBe(guestShip.ownerPlayerId)
      expect(leg.distance).toBeGreaterThan(0)
    }
    expect(carried.haulHistory.reduce((total, leg) => total + leg.distance, 0)).toBeCloseTo(
      2 * Math.hypot(nearby.x - target.x, nearby.y - target.y),
      10,
    )
    await visitor.client.gameplay.unloadItems.mutate({
      ...common,
      turn: back,
      shipId: guestShip.id,
      destination: source,
      pile: "DROP_OFF",
      itemIds: [c.id, d.id],
    })
    await advanceTestTurn(gameId, back, players, worker)
    expect((await other({ gameId })).stockpiles.colonies.find((p) => p.planetId === target.id)?.dropOff).toContainEqual(carried)
    await owner.client.gameplay.loadItems.mutate({ ...common, turn: back + 1, shipId: homeShip.id, planetId: target.id, itemIds: [c.id] })
    await advanceTestTurn(gameId, back + 1, players, worker)
    expect((await other({ gameId })).ships.find((s) => s.id === homeShip.id)?.cargo).toContainEqual(carried)
    const arrived = await flyTo({ gameId, players, worker, owner, destination: sun })
    const manifest = (await other({ gameId })).ships.find((s) => s.id === homeShip.id)?.cargo
    const atSun = manifest?.find((i) => i.id === c.id)
    Assert.isDefined(atSun)
    const newLegs = atSun.haulHistory.slice(carried.haulHistory.length)
    expect(newLegs.map((leg) => leg.turn)).toStrictEqual(Array.from({ length: arrived - back - 2 }, (_, i) => back + 2 + i))
    expect(newLegs.length).toBeGreaterThan(0)
    for (const leg of newLegs) {
      expect(leg.playerId).toBe(homeShip.ownerPlayerId)
      expect(leg.distance).toBeGreaterThan(0)
    }
    expect(atSun).toStrictEqual({ ...c, haulHistory: [...carried.haulHistory, ...newLegs] })
    const left = (await read({ gameId })).stockpiles.colonies.find((p) => p.planetId === target.id)?.dropOff.find((i) => i.id === d.id)
    expect(left).toStrictEqual({ ...d, haulHistory: carried.haulHistory })
    await owner.client.gameplay.unloadItems.mutate({
      ...common,
      turn: arrived,
      shipId: homeShip.id,
      destination: sun,
      pile: "DROP_OFF",
      itemIds: [c.id],
    })
    await advanceTestTurn(gameId, arrived, players, worker)
    expect((await other({ gameId })).stockpiles.sun.dropOff).toStrictEqual([
      { ...atSun, delivery: { turn: arrived, playerId: homeShip.ownerPlayerId } },
    ])
  }, 45000)
})
