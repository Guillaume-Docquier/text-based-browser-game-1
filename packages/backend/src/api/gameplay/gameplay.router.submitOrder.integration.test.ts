import { Assert, branded } from "@guillaume-docquier/tools-ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { OrderId, OrderIdSchema } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readOrders } from "#testing/subscribeToTrpc.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import type { SubmitOrderCommand } from "./submitOrder/submitOrder.command.ts"
import { SubmitOrderError, SubmitOrderErrorResponses } from "./submitOrder/submitOrder.error.ts"
import { buildMine } from "./testing/construction.ts"
import { createGameWithNonPlayer } from "./testing/createGameWithNonPlayer.ts"
import { startCargoGame } from "./testing/startCargoGame.ts"
import { startGame } from "./testing/startGame.ts"

function claimPlanet(gameId: GameId): Extract<SubmitOrderCommand, { type: typeof OrderType.CLAIM_PLANET }> {
  return { gameId, turn: TurnNumber.create(1), type: OrderType.CLAIM_PLANET, shipId: ShipId.create() }
}

describe("gameplay.router.submitOrder", () => {
  it("should reject an authenticated player who has not joined the unstarted game", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { gameId, nonPlayer } = await createGameWithNonPlayer(server)

    // Act
    const result = nonPlayer.client.gameplay.submitOrder.mutate(claimPlanet(gameId))

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
  })

  it("should accept private ship orders only at a completed Shipyard on the player's planet", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const gameId = await startGame(alice, bob)
    const api = alice.client.gameplay
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const construction = { ...(await buildMine(alice, gameId)), buildingType: BuildingType.SHIPYARD }
    await api.submitOrder.mutate(construction)
    const pending = await readOrders(alice.client, gameId)
    const build = { gameId, turn: 1, type: OrderType.BUILD_SHIP, shipType: ShipType.SCOUT }

    // Act & Assert
    await expect(api.submitOrder.mutate({ ...build, shipyardId: OrderIdSchema.parse(pending.orders[0]?.id) })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.BUILDING_NOT_FOUND,
    )
    await api.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    await bob.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const view = await api.getWorldView.query({ gameId })
    const yard = view.buildings.find(({ type }) => type === BuildingType.SHIPYARD)
    const center = view.buildings
      .filter(({ planetId }) => planetId === construction.planetId)
      .find(({ type }) => type === BuildingType.COMMAND_CENTER)
    Assert.isDefined(yard)
    Assert.isDefined(center)
    const order = { ...build, turn: 2, shipyardId: yard.id }
    await expect(api.submitOrder.mutate({ ...order, shipyardId: center.id })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.CANNOT_BUILD_SHIPS,
    )
    await expect(bob.client.gameplay.submitOrder.mutate(order)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.PLANET_NOT_OWNED)
    await api.submitOrder.mutate(order)
    await expect(api.submitOrder.mutate({ ...order, shipType: ShipType.TRANSPORT })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.SHIPYARD_ALREADY_ORDERED,
    )
    expect((await readOrders(alice.client, gameId)).orders).toStrictEqual([
      { ...order, playerId: view.player.id, id: expect.any(String), cost: 10 },
    ])
    expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
  })

  it("should build at two Shipyards alongside construction and let the new ships move next turn", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const gameId = await startGame(alice)
    const api = alice.client.gameplay
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const mine = await buildMine(alice, gameId)
    for (const turn of [1, 2]) {
      await api.submitOrder.mutate({ ...mine, turn, area: turn + 2, buildingType: BuildingType.SHIPYARD })
      await api.updateReadiness.mutate({ gameId, turn, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    }
    const view = await api.getWorldView.query({ gameId })
    const [first, second] = view.buildings.filter(({ type }) => type === BuildingType.SHIPYARD)
    Assert.isDefined(first)
    Assert.isDefined(second)
    const system = view.galaxy.systems.find(({ planets }) => planets.some(({ id }) => id === mine.planetId))
    Assert.isDefined(system)
    const home = system.planets.find(({ id }) => id === mine.planetId)
    Assert.isDefined(home)
    const colony = { gameId, turn: 3, type: OrderType.BUILD_SHIP, shipyardId: first.id, shipType: ShipType.COLONY }
    const transport = { ...colony, shipyardId: second.id, shipType: ShipType.TRANSPORT }

    // Act & Assert
    expect(view.player.credits).toBe(90)
    await api.submitOrder.mutate({ ...mine, turn: 3, area: 5 })
    await api.submitOrder.mutate(colony)
    await expect(api.submitOrder.mutate({ ...colony, shipyardId: second.id })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.INSUFFICIENT_CREDITS,
    )
    await api.submitOrder.mutate(transport)
    const committed = await readOrders(alice.client, gameId)
    const canceled = committed.orders.filter((order) => order.type === OrderType.BUILD_SHIP).find((order) => order.shipyardId === second.id)
    Assert.isDefined(canceled)
    expect(canceled.cost).toBe(20)
    await api.cancelOrder.mutate({ gameId, turn: 3, orderId: canceled.id })
    expect((await readOrders(alice.client, gameId)).orders).toStrictEqual(committed.orders.filter(({ id }) => id !== canceled.id))
    await api.submitOrder.mutate({ ...transport, shipType: ShipType.SCOUT })
    await api.updateReadiness.mutate({ gameId, turn: 3, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")

    const next = await api.getWorldView.query({ gameId })
    expect(next.player.credits).toBe(90 + 5 - 7 - 50 - 10)
    expect(next.buildings).toContainEqual(expect.objectContaining({ type: BuildingType.MINE, area: 5 }))
    expect(next.ships).toHaveLength(3)
    for (const type of [ShipType.COLONY, ShipType.SCOUT]) {
      const ship = next.ships.find((item) => item.type === type)
      Assert.isDefined(ship)
      expect(ship).toMatchObject({
        ownerPlayerId: view.player.id,
        x: home.x,
        y: home.y,
        navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: mine.planetId }) }),
      })
      await api.submitOrder.mutate({
        gameId,
        turn: 4,
        type: OrderType.MOVE_SHIP,
        shipId: ship.id,
        destination: BodyRef.star({ starId: system.star.id }),
      })
    }
    expect((await readOrders(alice.client, gameId)).orders).toHaveLength(2)
  })

  it("should reject a cargo transfer from another player's warehouse to a visiting ship", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { gameId, visitor, visitingShip, loadScout } = await startCargoGame(server, db)

    // Act
    const result = visitor.client.gameplay.submitOrder.mutate({ ...loadScout, to: visitingShip })

    // Assert
    await expect(result).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.INVALID_INVENTORIES)
    expect((await readOrders(visitor.client, gameId)).orders).toStrictEqual([])
  })

  it("should reserve the metal and the Scout's cargo space when accepting a transfer", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { owner, gameId, loadScout, transport, second } = await startCargoGame(server, db)
    const api = owner.client.gameplay

    // Act & Assert
    await api.submitOrder.mutate(loadScout)
    await expect(api.submitOrder.mutate({ ...loadScout, to: transport })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.UNAVAILABLE_RESOURCES,
    )
    await expect(api.submitOrder.mutate({ ...loadScout, from: loadScout.to, to: transport })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.UNAVAILABLE_RESOURCES,
    )
    await expect(api.submitOrder.mutate({ ...loadScout, resourceIds: [second.id] })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.INSUFFICIENT_CARGO_SPACE,
    )
    expect((await readOrders(owner.client, gameId)).orders).toMatchObject([loadScout])
  })

  it("should allow a loaded Transport to send one of its two items to an empty Scout", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { owner, gameId, loadScout, transport, first, second, advanceToTurn } = await startCargoGame(server, db)
    const api = owner.client.gameplay
    await api.submitOrder.mutate({ ...loadScout, to: transport, resourceIds: [first.id, second.id] })
    await advanceToTurn(8)
    const transfer = { ...loadScout, turn: 8, from: transport }

    // Act
    await api.submitOrder.mutate(transfer)

    // Assert
    expect((await readOrders(owner.client, gameId)).orders).toMatchObject([transfer])
  })

  it("should check the location of each selected resource and the Scout's occupied slot after a transfer resolves", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const { owner, gameId, loadScout, transport, first, second, advanceToTurn } = await startCargoGame(server, db)
    const api = owner.client.gameplay
    await api.submitOrder.mutate(loadScout)
    await advanceToTurn(8)

    // Act & Assert
    const mixedBatch = { ...loadScout, turn: 8, to: transport, resourceIds: [second.id, first.id] }
    await expect(api.submitOrder.mutate(mixedBatch)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.UNAVAILABLE_RESOURCES)
    const loadFullScout = { ...loadScout, turn: 8, resourceIds: [second.id] }
    await expect(api.submitOrder.mutate(loadFullScout)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.INSUFFICIENT_CARGO_SPACE)
    expect((await readOrders(owner.client, gameId)).orders).toStrictEqual([])
  })

  it("should reject claims on missing, foreign and ineligible ships without reserving an action", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const gameId = await startGame(alice, bob)
    const api = alice.client.gameplay
    const view = await api.getWorldView.query({ gameId })
    const ship = view.ships.find(({ ownerPlayerId }) => ownerPlayerId === view.player.id)
    const homeSystem = view.galaxy.systems.find(({ planets }) =>
      planets.filter((planet) => planet.state !== ObservationState.UNKNOWN).some((planet) => planet.ownerPlayerId === view.player.id),
    )
    Assert.isDefined(ship)
    Assert.isDefined(homeSystem)
    const claim = { gameId, turn: 1, type: OrderType.CLAIM_PLANET, shipId: ship.id }
    const otherGameId = await startGame(alice)

    // Act & Assert
    await expect(api.submitOrder.mutate({ ...claim, gameId: otherGameId })).rejects.toMatchErrorResponse(
      SubmitOrderErrorResponses.SHIP_NOT_FOUND,
    )
    await expect(bob.client.gameplay.submitOrder.mutate(claim)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_NOT_OWNED)
    await expect(api.submitOrder.mutate(claim)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_MISSING_ABILITY)
    expect((await readOrders(alice.client, gameId)).orders).toStrictEqual([])
    expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
    const move = { ...claim, type: OrderType.MOVE_SHIP, destination: BodyRef.star({ starId: homeSystem.star.id }) }
    await api.submitOrder.mutate(move)
    expect((await readOrders(alice.client, gameId)).orders).toStrictEqual([
      { ...move, id: expect.any(String), playerId: view.player.id, cost: 1 },
    ])
  })

  it("should allow a private claim after arrival, release the ship on cancellation and accept a claim with zero credits available", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const gameId = await startGame(alice, bob)
    const api = alice.client.gameplay
    const { turnProcessor } = await createTurnProcessorStub({ db })
    async function resolve(turn: number): Promise<void> {
      await api.updateReadiness.mutate({ gameId, turn, isReady: true })
      await bob.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    }

    const construction = { ...(await buildMine(alice, gameId)), buildingType: BuildingType.SHIPYARD }
    await api.submitOrder.mutate(construction)
    await resolve(1)
    const home = await api.getWorldView.query({ gameId })
    const shipyard = home.buildings.find(({ type }) => type === BuildingType.SHIPYARD)
    const system = home.galaxy.systems.find(({ planets }) => planets.some(({ id }) => id === construction.planetId))
    const planet = system?.planets
      .filter((planet) => planet.state !== ObservationState.UNKNOWN)
      .find((planet) => planet.ownerPlayerId === null)
    Assert.isDefined(shipyard)
    Assert.isDefined(planet)
    const buildColony = { gameId, turn: 2, type: OrderType.BUILD_SHIP, shipyardId: shipyard.id, shipType: ShipType.COLONY }
    await api.submitOrder.mutate(buildColony)
    await resolve(2)
    const ship = (await api.getWorldView.query({ gameId })).ships.find(({ type }) => type === ShipType.COLONY)
    Assert.isDefined(ship)
    const claim = { gameId, turn: 4, type: OrderType.CLAIM_PLANET, shipId: ship.id }
    const move = { ...claim, type: OrderType.MOVE_SHIP, destination: BodyRef.planet({ planetId: construction.planetId }) }

    // Act & Assert
    const forged = { ...claim, turn: 3, planetId: planet.id }
    await expect(api.submitOrder.mutate(forged)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.PLANET_ALREADY_CLAIMED)
    await api.submitOrder.mutate({ ...construction, buildingType: BuildingType.COMMAND_CENTER, turn: 3, area: 4 })
    await api.submitOrder.mutate({ ...move, turn: 3, destination: BodyRef.planet({ planetId: planet.id }) })
    await resolve(3)
    const arrived = await api.getWorldView.query({ gameId })
    const submission = { ...claim, cost: 99, planetId: construction.planetId }
    await api.submitOrder.mutate(submission)
    const committed = await readOrders(alice.client, gameId)
    expect(committed.orders).toStrictEqual([{ ...claim, id: expect.any(String), playerId: home.player.id, cost: 0 }])
    expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
    await expect(api.submitOrder.mutate(claim)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_IS_CLAIMING_PLANET)
    await expect(api.submitOrder.mutate(move)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_IS_CLAIMING_PLANET)
    expect(await readOrders(alice.client, gameId)).toStrictEqual(committed)
    expect(await api.getWorldView.query({ gameId })).toStrictEqual(arrived)

    await api.cancelOrder.mutate({ gameId, turn: 4, orderId: OrderIdSchema.parse(committed.orders[0]?.id) })
    await api.submitOrder.mutate(move)
    await expect(api.submitOrder.mutate(claim)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_IS_DEPARTING)
    const replacement = await readOrders(alice.client, gameId)
    expect(replacement.orders).toStrictEqual([{ ...move, id: expect.any(String), playerId: home.player.id, cost: 1 }])
    await api.cancelOrder.mutate({ gameId, turn: 4, orderId: OrderIdSchema.parse(replacement.orders[0]?.id) })
    await resolve(4)
    const next = await api.getWorldView.query({ gameId })
    expect(next.ships).toStrictEqual(arrived.ships)
    expect(next.galaxy.systems.flatMap(({ planets }) => planets).find(({ id }) => id === planet.id)).toStrictEqual({
      ...planet,
      observedTurn: 5,
    })
    expect(next.buildings).toStrictEqual(arrived.buildings)
    expect(next.player.credits).toBe(50)

    await api.submitOrder.mutate({ ...buildColony, turn: 5 })
    const [reserved] = (await readOrders(alice.client, gameId)).orders
    expect(reserved?.cost).toBe(next.player.credits)
    await api.submitOrder.mutate({ ...claim, turn: 5 })
    const orders = (await readOrders(alice.client, gameId)).orders
    expect(orders).toHaveLength(2)
    expect(orders).toContainEqual(reserved)
    expect(orders).toContainEqual({ ...claim, turn: 5, id: expect.any(String), playerId: home.player.id, cost: 0 })
  })

  it("should keep moves private and release the ship after cancellation", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const gameId = await startGame(alice, bob)
    const api = alice.client.gameplay
    const view = await api.getWorldView.query({ gameId })
    const ship = view.ships.find((s) => s.ownerPlayerId === view.player.id)
    Assert.isDefined(ship)
    const system = view.galaxy.systems.find((s) =>
      s.planets.filter((planet) => planet.state !== ObservationState.UNKNOWN).some((planet) => planet.ownerPlayerId === view.player.id),
    )
    Assert.isDefined(system)
    const home = system.planets
      .filter((planet) => planet.state !== ObservationState.UNKNOWN)
      .find((planet) => planet.ownerPlayerId === view.player.id)
    Assert.isDefined(home)
    const order = { gameId, turn: 1, shipId: ship.id, type: OrderType.MOVE_SHIP, destination: BodyRef.star({ starId: system.star.id }) }
    const badRequest = { data: { code: "BAD_REQUEST" } }

    // Act & Assert
    await expect(bob.client.gameplay.submitOrder.mutate(order)).rejects.toMatchObject(badRequest)
    await expect(api.submitOrder.mutate({ ...order, shipId: ShipId.create() })).rejects.toMatchObject(badRequest)
    await expect(api.submitOrder.mutate({ ...order, destination: BodyRef.planet({ planetId: home.id }) })).rejects.toMatchObject(badRequest)
    await expect(api.submitOrder.mutate({ ...order, destination: BodyRef.planet({ planetId: PlanetId.create() }) })).rejects.toMatchObject(
      badRequest,
    )
    const forged = { ...order, cost: 99, speed: 99 }
    await api.submitOrder.mutate(forged)
    const committed = await readOrders(alice.client, gameId)
    expect(committed.orders).toStrictEqual([{ ...order, id: expect.any(String), playerId: view.player.id, cost: 1 }])
    expect((await readOrders(bob.client, gameId)).orders).toStrictEqual([])
    expect((await api.getWorldView.query({ gameId })).ships).toStrictEqual(view.ships)
    await expect(api.submitOrder.mutate(order)).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_IS_DEPARTING)
    expect(await readOrders(alice.client, gameId)).toStrictEqual(committed)
    await api.cancelOrder.mutate({ gameId, turn: 1, orderId: OrderIdSchema.parse(committed.orders[0]?.id) })
    await api.submitOrder.mutate(order)
    expect((await readOrders(alice.client, gameId)).orders).toHaveLength(1)
  })

  it("should persist a trip across turns, charge once and accept a new move at the destination star", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using server = new ApiServer(await createApiStub({ db }))
    const alice = await server.createClient({ authenticated: true })
    const gameId = await startGame(alice)
    const api = alice.client.gameplay
    const view = await api.getWorldView.query({ gameId })
    const [ship] = view.ships
    Assert.isDefined(ship)
    const sol = view.galaxy.systems.find((s) => s.star.state === ObservationState.EXPLORED)
    Assert.isDefined(sol)
    const [planet] = sol.planets
    Assert.isDefined(planet)
    const distance = Math.hypot(ship.x - sol.star.x, ship.y - sol.star.y)
    const cost = Math.ceil(5 * distance)
    const destination = BodyRef.star({ starId: sol.star.id })
    const order = { gameId, shipId: ship.id, type: OrderType.MOVE_SHIP, destination }
    const { turnProcessor } = await createTurnProcessorStub({ db })
    const turns = Math.ceil(distance / 2)

    // Act & Assert
    await api.submitOrder.mutate({ ...order, turn: 1 })
    for (let turn = 1; turn < turns; turn++) {
      await api.updateReadiness.mutate({ gameId, turn, isReady: true })
      expect(await turnProcessor.processNextDueTurn()).toBe("processed")
      const current = await api.getWorldView.query({ gameId })
      expect(current.player.credits).toBe(100 + 5 * turn - cost)
      expect(current.ships).toMatchObject([
        {
          id: ship.id,
          x: ship.x + (sol.star.x - ship.x) * ((turn * 2) / distance),
          y: ship.y + (sol.star.y - ship.y) * ((turn * 2) / distance),
          navigation: { destination, turnsTraveled: turn, turnsRequired: turns },
        },
      ])
      await expect(
        api.submitOrder.mutate({ ...order, turn: turn + 1, destination: BodyRef.planet({ planetId: planet.id }) }),
      ).rejects.toMatchErrorResponse(SubmitOrderErrorResponses.SHIP_IN_TRANSIT)
    }
    await api.updateReadiness.mutate({ gameId, turn: turns, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const arrival = await api.getWorldView.query({ gameId })
    expect(arrival.ships).toStrictEqual([
      { ...ship, x: sol.star.x, y: sol.star.y, navigation: NavigationState.stationed({ at: destination }) },
    ])
    const nextDestination = BodyRef.planet({ planetId: planet.id })
    await api.submitOrder.mutate({ ...order, turn: turns + 1, destination: nextDestination })
    await api.updateReadiness.mutate({ gameId, turn: turns + 1, isReady: true })
    expect(await turnProcessor.processNextDueTurn()).toBe("processed")
    const atPlanet = await api.getWorldView.query({ gameId })
    expect(atPlanet.ships).toStrictEqual([
      { ...ship, x: planet.x, y: planet.y, navigation: NavigationState.stationed({ at: nextDestination }) },
    ])
  })

  it("should accept a valid payload and add the order to the player's order list", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    const order = await buildMine(player, gameId)

    // Act
    await player.client.gameplay.submitOrder.mutate(order)

    // Assert
    expect(await readOrders(player.client, gameId)).toStrictEqual({
      turn: 1,
      orders: [{ ...order, cost: 7, playerId: player.account.id, id: expect.any(String) }],
    })
  })

  it("should reject builds on missing planets, other players' planets and occupied areas", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const opponent = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player, opponent)
    const order = await buildMine(player, gameId)
    const opponentOrder = await buildMine(opponent, gameId)

    // Act & Assert
    const badRequest = { data: { code: "BAD_REQUEST" } }
    await expect(player.client.gameplay.submitOrder.mutate({ ...order, planetId: PlanetId.create() })).rejects.toMatchObject(badRequest)
    await expect(player.client.gameplay.submitOrder.mutate(opponentOrder)).rejects.toMatchObject(badRequest)
    await expect(player.client.gameplay.submitOrder.mutate({ ...order, area: 1 })).rejects.toMatchObject(badRequest)
    expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
  })

  it("should release the reserved area and construction capacity when a build is canceled", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    const order = await buildMine(player, gameId)
    await player.client.gameplay.submitOrder.mutate(order)
    const initial = await readOrders(player.client, gameId)
    const orderId = OrderIdSchema.parse(initial.orders[0]?.id)
    const replacement = { ...order, buildingType: BuildingType.SHIPYARD }

    // Act & Assert
    await expect(player.client.gameplay.submitOrder.mutate({ ...order, area: 4 })).rejects.toMatchObject({
      data: { code: "BAD_REQUEST" },
    })
    expect(await readOrders(player.client, gameId)).toStrictEqual(initial)
    await player.client.gameplay.cancelOrder.mutate({ gameId, turn: 1, orderId })
    await player.client.gameplay.submitOrder.mutate(replacement)
    expect(await readOrders(player.client, gameId)).toStrictEqual({
      turn: 1,
      orders: [{ ...replacement, cost: 10, playerId: player.account.id, id: expect.any(String) }],
    })
  })

  it("should assign the order ID, player ID and cost when the client supplies its own", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const opponent = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player, opponent)
    const order = await buildMine(player, gameId)
    const submission = { ...order, id: OrderId.create(), playerId: opponent.account.id, cost: 1 }

    // Act
    await player.client.gameplay.submitOrder.mutate(submission)

    // Assert
    const snapshot = await readOrders(player.client, gameId)
    const id = OrderIdSchema.parse(snapshot.orders[0]?.id)
    expect(id).not.toBe(submission.id)
    expect(snapshot).toStrictEqual({ turn: 1, orders: [{ ...order, id, playerId: player.account.id, cost: 7 }] })
  })

  it("should reject an invalid payload without adding an order", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)

    // Act
    const result = player.client.gameplay.submitOrder.mutate({ ...claimPlanet(gameId), shipId: "invalid" })

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } })
    expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
  })

  it("should reject an anonymous request", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const { client } = await apiServer.createClient({ authenticated: false })

    // Act
    const result = client.gameplay.submitOrder.mutate(claimPlanet(branded<GameId>(1)))

    // Assert
    await expect(result).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
  })

  it("should reject the request when the player is ready", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const opponent = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player, opponent)
    const order = await buildMine(player, gameId)
    await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

    // Act
    const result = player.client.gameplay.submitOrder.mutate(order)

    // Assert
    await expect(result).rejects.toMatchErrorResponse(SubmitOrderErrorResponses[SubmitOrderError.PLAYER_READY])
    expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
  })

  it("should reject the request for the wrong turn", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    const order = await buildMine(player, gameId)

    // Act
    const result = player.client.gameplay.submitOrder.mutate({ ...order, turn: 2 })

    // Assert
    await expect(result).rejects.toMatchErrorResponse(SubmitOrderErrorResponses[SubmitOrderError.TURN_NOT_OPEN])
    expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
  })

  it("should reject the request after the turn closes", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    using apiServer = new ApiServer(await createApiStub({ db }))
    const player = await apiServer.createClient({ authenticated: true })
    const gameId = await startGame(player)
    const order = await buildMine(player, gameId)
    await player.client.gameplay.updateReadiness.mutate({ gameId, turn: 1, isReady: true })

    // Act
    const result = player.client.gameplay.submitOrder.mutate(order)

    // Assert
    await expect(result).rejects.toMatchErrorResponse(SubmitOrderErrorResponses[SubmitOrderError.TURN_NOT_OPEN])
    expect(await readOrders(player.client, gameId)).toStrictEqual({ turn: 1, orders: [] })
  })
})
