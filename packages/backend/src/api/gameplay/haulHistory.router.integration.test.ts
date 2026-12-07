import { Assert } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { Item } from "shared/domain/world/Item.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { aboard, loadTransports } from "#testing/loadTransports.ts"
import { advanceTestTurn, flyTo } from "#testing/scoutPlanet.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"

describe("visible haul history", () => {
  it("should meet PVR-0020 A visible item exposes its successive haulers and distances, its metal producer or its alloy refiner and source metals. Transfers preserve identity and history across changes of owner and location.", async () => {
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
    expectTravelLegs(carried.haulHistory, guestShip.ownerPlayerId, start, back)
    expect(carried.haulHistory.reduce((total, leg) => total + leg.distance, 0)).toBeCloseTo(
      2 * Math.hypot(nearby.x - target.x, nearby.y - target.y),
      10,
    )
    await visitor.client.gameplay.unloadItems.mutate({
      ...common,
      turn: back,
      shipId: guestShip.id,
      destination: source,
      output: "owner",
      itemIds: [c.id, d.id],
    })
    await advanceTestTurn(gameId, back, players, worker)
    expect(
      (await other({ gameId })).warehouses.colonies
        .find((p) => p.planetId === target.id)
        ?.items.filter((item) => item.ownerPlayerId !== null),
    ).toContainEqual({ ...carried, location: { kind: "warehouse", planetId: target.id }, ownerPlayerId: homeShip.ownerPlayerId })
    await owner.client.gameplay.loadItems.mutate({ ...common, turn: back + 1, shipId: homeShip.id, planetId: target.id, itemIds: [c.id] })
    await advanceTestTurn(gameId, back + 1, players, worker)
    expect((await other({ gameId })).ships.find((s) => s.id === homeShip.id)?.cargo).toContainEqual(aboard(carried, homeShip))
    const arrived = await flyTo({ gameId, players, worker, owner, destination: sun })
    const manifest = (await other({ gameId })).ships.find((s) => s.id === homeShip.id)?.cargo
    const atSun = manifest?.find((i) => i.id === c.id)
    Assert.isDefined(atSun)
    const newLegs = atSun.haulHistory.slice(carried.haulHistory.length)
    expect(newLegs.length).toBeGreaterThan(0)
    expectTravelLegs(newLegs, homeShip.ownerPlayerId, back + 2, arrived)
    expect(atSun).toStrictEqual({ ...aboard(c, homeShip), haulHistory: [...carried.haulHistory, ...newLegs] })
    const left = (await read({ gameId })).warehouses.colonies
      .find((p) => p.planetId === target.id)
      ?.items.filter((item) => item.ownerPlayerId !== null)
      .find((i) => i.id === d.id)
    expect(left).toStrictEqual({
      ...d,
      location: { kind: "warehouse", planetId: target.id },
      ownerPlayerId: homeShip.ownerPlayerId,
      haulHistory: carried.haulHistory,
    })
    await owner.client.gameplay.unloadItems.mutate({
      ...common,
      turn: arrived,
      shipId: homeShip.id,
      destination: sun,
      output: "public",
      itemIds: [c.id],
    })
    await advanceTestTurn(gameId, arrived, players, worker)
    expect((await other({ gameId })).warehouses.sun.items).toStrictEqual([
      { ...atSun, location: { kind: "sun" }, ownerPlayerId: null, delivery: { turn: arrived, playerId: homeShip.ownerPlayerId } },
    ])
  }, 45000)
})

function expectTravelLegs(legs: Item["haulHistory"], playerId: PlayerId, departure: number, arrival: number): void {
  expect(legs.map((leg) => leg.turn)).toStrictEqual(Array.from({ length: arrival - departure }, (_, i) => departure + i))
  for (const leg of legs) {
    expect(leg.playerId).toBe(playerId)
    expect(leg.distance).toBeGreaterThan(0)
  }
}
