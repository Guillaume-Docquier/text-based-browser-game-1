import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { describe, it, expect } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import type { PlanetView } from "#api/types.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readOrders } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import { CancelOrderErrorResponses } from "./cancelOrder/cancelOrder.error.ts"
import { SubmitOrderErrorResponses } from "./submitOrder/submitOrder.error.ts"
import { homePlanet } from "./testing/homePlanet.ts"

function miningPlayers<T>(state: ObservationState, alice: T, bob: T): [T, T] {
  return state === ObservationState.VISIBLE ? [alice, bob] : [bob, alice]
}
async function startMiningGame(
  server: ApiServer,
): Promise<{ owner: AuthenticatedApiClient; visitor: AuthenticatedApiClient; gameId: GameId; target: PlanetView }> {
  const alice = await server.createClient({ authenticated: true })
  const bob = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await alice.client.games.create.mutate({
    configuration: createGameConfigurationStub({ nbSeats: 2, mapGenerationSeed: 4 }),
  })
  await bob.client.games.join.mutate({ gameId })
  await alice.client.games.startGame.mutate({ gameId })
  const initial = await alice.client.gameplay.getWorldView.query({ gameId })
  const target = initial.galaxy.systems.flatMap((system) => system.planets).find((planet) => planet.coordinates === "53:29:25")
  Assert.isDefined(target)
  const [owner, visitor] = miningPlayers(target.state, alice, bob)

  return { owner, visitor, gameId, target }
}
describe("Transfer cargo", () => {
  it("should reserve individual metal and replacement slots privately, then show resolved cargo in vision", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { owner, visitor, gameId, target } = await startMiningGame(server)
    const api = owner.client.gameplay
    const observer = visitor.client.gameplay
    const { turnProcessor } = await createTurnProcessorStub({ db })
    async function finish(turn: number): Promise<void> {
      await api.updateReadiness.mutate({ gameId, turn, isReady: true })
      await observer.updateReadiness.mutate({ gameId, turn, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    }
    const start = await api.getWorldView.query({ gameId })
    const home = homePlanet(start)
    const transport = start.ships.find((ship) => ship.ownerPlayerId === start.player.id)
    Assert.isDefined(transport)
    const build = { gameId, type: OrderType.BUILD_STRUCTURE, planetId: home.id, area: 3 }
    await api.submitOrder.mutate({ ...build, turn: 1, buildingType: BuildingType.SHIPYARD })
    await finish(1)
    const yard = (await api.getWorldView.query({ gameId })).buildings.find((building) => building.type === BuildingType.SHIPYARD)
    Assert.isDefined(yard)
    const makeShip = { gameId, type: OrderType.BUILD_SHIP, shipyardId: yard.id }
    await api.submitOrder.mutate({ ...makeShip, turn: 2, shipType: ShipType.COLONY })
    await finish(2)
    const colony = (await api.getWorldView.query({ gameId })).ships.find((ship) => ship.type === ShipType.COLONY)
    Assert.isDefined(colony)
    const move = { gameId, type: OrderType.MOVE_SHIP, destination: BodyRef.planet({ planetId: target.id }) }
    await api.submitOrder.mutate({ ...move, turn: 3, shipId: colony.id })
    await api.submitOrder.mutate({ ...makeShip, turn: 3, shipType: ShipType.SCOUT })
    await finish(3)
    await api.submitOrder.mutate({ gameId, turn: 4, type: OrderType.CLAIM_PLANET, shipId: colony.id })
    await finish(4)
    const scout = (await api.getWorldView.query({ gameId })).ships.find((ship) => ship.type === ShipType.SCOUT)
    Assert.isDefined(scout)
    await api.submitOrder.mutate({ ...build, turn: 5, planetId: target.id, area: 2, buildingType: BuildingType.MINE })
    await api.submitOrder.mutate({ ...move, turn: 5, shipId: scout.id })
    await api.submitOrder.mutate({ ...move, turn: 5, shipId: transport.id })
    const other = await observer.getWorldView.query({ gameId })
    const visiting = other.ships.find((ship) => ship.ownerPlayerId === other.player.id)
    Assert.isDefined(visiting)
    await observer.submitOrder.mutate({ ...move, turn: 5, shipId: visiting.id })
    await finish(5)
    await finish(6)
    const { inventory } = await api.getWorldView.query({ gameId })
    const [first, second] = inventory
    Assert.isDefined(first)
    Assert.isDefined(second)
    const warehouse = InventoryRef.planet({ planetId: target.id })
    const hold = InventoryRef.ship({ shipId: transport.id })
    const slot = InventoryRef.ship({ shipId: scout.id })
    const load = { gameId, turn: 7, type: OrderType.TRANSFER_CARGO, from: warehouse, to: slot, resourceIds: [first.id] }
    // Act & Assert
    await expect(observer.submitOrder.mutate({ ...load, to: InventoryRef.ship({ shipId: visiting.id }) })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.INVALID_INVENTORIES,
    )
    await api.submitOrder.mutate(load)
    await expect(api.submitOrder.mutate({ ...load, to: hold })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.UNAVAILABLE_RESOURCES,
    )
    await expect(api.submitOrder.mutate({ ...load, from: slot, to: hold })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.UNAVAILABLE_RESOURCES,
    )
    await expect(api.submitOrder.mutate({ ...load, resourceIds: [second.id] })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.INSUFFICIENT_CARGO_SPACE,
    )
    expect((await observer.getWorldView.query({ gameId })).inventory).toStrictEqual(inventory)
    expect((await readOrders(visitor.client, gameId)).orders).toStrictEqual([])
    await finish(7)
    const loaded = await api.getWorldView.query({ gameId })
    expect(loaded.inventory.filter((item) => item.id === first.id)).toStrictEqual([{ ...first, location: slot }])
    expect((await observer.getWorldView.query({ gameId })).inventory).toStrictEqual(loaded.inventory)
    expect((await readOrders(owner.client, gameId)).orders).toStrictEqual([])
    const send = { ...load, turn: 8, from: slot, to: hold }
    const receive = { ...load, turn: 8, resourceIds: [second.id] }
    await api.submitOrder.mutate(send)
    const [outgoing] = (await readOrders(owner.client, gameId)).orders
    Assert.isDefined(outgoing)
    await api.submitOrder.mutate(receive)
    const orders = (await readOrders(owner.client, gameId)).orders
    const incoming = orders.find((order) => order.id !== outgoing.id)
    Assert.isDefined(incoming)
    const cancel = { gameId, turn: 8, orderId: outgoing.id }
    await expect(api.cancelOrder.mutate(cancel)).rejects.toMatchErrorResponse(CancelOrderErrorResponses.INSUFFICIENT_CARGO_SPACE)
    expect((await readOrders(owner.client, gameId)).orders).toStrictEqual(orders)
    await api.cancelOrder.mutate({ ...cancel, orderId: incoming.id })
    await api.cancelOrder.mutate(cancel)
    await api.submitOrder.mutate(send)
    await api.submitOrder.mutate(receive)
    await finish(8)
    const resolved = await api.getWorldView.query({ gameId })
    expect(resolved.inventory.filter((item) => [first.id, second.id].includes(item.id))).toStrictEqual([
      { ...first, location: hold },
      { ...second, location: slot },
    ])
  })
})
