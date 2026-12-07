import { Assert, branded } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { AcceptedOrder, Order } from "shared/domain/orders/Order.ts"
import type { ItemId } from "shared/domain/world/Item.ts"
import type { ShipId } from "shared/domain/world/ships/Ship.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { OrdersRepository } from "./orders.repository.ts"

describe("OrdersRepository", () => {
  it("should store every instruction in the same turn and cancels a whole load only for its owner", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await alice.client.games.create.mutate({ configuration: createGameConfigurationStub({ nbSeats: 2 }) })
    await bob.client.games.join.mutate({ gameId })
    await alice.client.games.startGame.mutate({ gameId })
    const view = await alice.client.gameplay.getPlayerView.query({ gameId })
    const opponent = Object.values(view.opponents)[0]
    const building = view.buildings[0]
    Assert.isDefined(building)
    Assert.isDefined(opponent)
    const turn = { gameId, turn: 1 }
    const owner = { ...turn, playerId: view.player.id }
    const other = { ...turn, playerId: opponent.id }
    const shipId = branded<ShipId>("T-1")
    const itemIds = [branded<ItemId>("M-1"), branded<ItemId>("M-2")]
    const load = { type: "load", shipId, itemIds } as const
    const instructions: Order[] = [
      load,
      { type: "movement", shipId, destination: { kind: "star", id: "sun" } },
      { type: "unload", shipId, itemIds, output: "owner" },
      { type: "construction", buildingId: building.id, site: 1, buildingType: "MINE" },
      { type: "shipbuilding", buildingId: building.id, shipType: "SCOUT" },
      { type: "colonization", shipId },
      { type: "release", planetId: building.planetId, itemIds },
      {
        type: "refining",
        buildingId: building.id,
        itemIds: [...itemIds, branded<ItemId>("M-3"), branded<ItemId>("M-4")],
        output: "public",
      },
    ]
    const saved = await db.transaction(async (tx) => {
      const repo = new OrdersRepository(tx)
      const rows: AcceptedOrder[] = []
      for (const payload of instructions) {
        rows.push(await repo.insert(owner, payload))
      }
      return { rows, opponentLoad: await repo.insert(other, load) }
    })
    const loadOrder = saved.rows[0]
    Assert.isDefined(loadOrder)

    // Act
    const before = await db.transaction(async (tx) => {
      const repo = new OrdersRepository(tx)
      return { personal: await repo.read(owner), wholeTurn: await repo.read(turn) }
    })
    const canceled = await db.transaction(async (tx) => {
      const repo = new OrdersRepository(tx)
      return [await repo.cancel(other, loadOrder.id), await repo.cancel(owner, loadOrder.id)]
    })
    const after = await db.transaction(async (tx) => await new OrdersRepository(tx).read(turn))

    // Assert
    const sorted = (orders: AcceptedOrder[]): AcceptedOrder[] => orders.toSorted((a, b) => a.id.localeCompare(b.id))
    expect(saved.rows.map((order) => order.payload)).toStrictEqual(instructions)
    expect(before.personal).toStrictEqual(sorted(saved.rows))
    expect(before.wholeTurn).toStrictEqual(sorted([...saved.rows, saved.opponentLoad]))
    expect(canceled).toStrictEqual([false, true])
    expect(after).toStrictEqual(sorted([...saved.rows.slice(1), saved.opponentLoad]))
  })
})
