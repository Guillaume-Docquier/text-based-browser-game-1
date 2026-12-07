import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { OrderIdSchema, SubmitOrderSchema, type Order, type AcceptedOrder } from "#shared/domain/orders/Order.ts"
import type { OrderFacts } from "#shared/domain/orders/orderRules.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BUILDING_ACTIONS, BUILDING_DEFINITIONS, type BuildingDefinitions } from "#shared/domain/world/buildings/buildingDefinitions.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ShipIdSchema, SHIP_TEMPLATES } from "#shared/domain/world/ships/Ship.ts"
import { quoteTravel, type TravelBody } from "#shared/domain/world/ships/travel.ts"
import { createLocatedMetalStub } from "#shared/domain/world/warehouse.stub.ts"
import { advanceShips } from "#shared/turn-resolution/advanceShips.ts"
import { planTurn } from "./planTurn.ts"

function scenario(): {
  facts: OrderFacts
  home: ReturnType<typeof createPlanetStub>
  frontier: ReturnType<typeof createPlanetStub>
  center: ReturnType<typeof createBuildingStub>
  yard: ReturnType<typeof createBuildingStub>
  trade: ReturnType<typeof createBuildingStub>
  colony: OrderFacts["ships"][number]
  hauler: OrderFacts["ships"][number]
  destination: TravelBody
  origin: TravelBody
  orders: AcceptedOrder[]
} {
  const playerId = createPlayerStub().id
  const home = createPlanetStub({ id: "home", ownerPlayerId: playerId, area: 5 })
  const frontier = createPlanetStub({ id: "frontier" })
  const center = createBuildingStub({ planetId: home.id, site: 0 })
  const yard = createBuildingStub({ planetId: home.id, type: "SHIPYARD", site: 1 })
  const trade = createBuildingStub({ planetId: home.id, type: "TRADE_CENTER", site: 2 })
  const hauler = {
    id: ShipIdSchema.parse("T-1"),
    type: "TRANSPORT",
    ownerPlayerId: playerId,
    planetId: home.id,
    starId: null,
    trip: null,
  } as const
  const colony = { ...hauler, id: ShipIdSchema.parse("C-1"), type: "COLONY_SHIP", planetId: frontier.id } as const
  const origin: TravelBody = { id: home.id, kind: "planet", coordinates: "1:1:0", name: "Home", x: 0, y: 0 }
  const destination: TravelBody = { id: "sun", kind: "star", coordinates: "0:0:0", name: "Sun", x: 10.25, y: 0 }
  const scope = { gameId: GameIdSchema.parse(1), playerId, turn: 4 }
  const facts: OrderFacts = {
    ...scope,
    balance: "100",
    planets: [home, frontier],
    buildings: [center, yard, trade],
    ships: [hauler, colony],
    items: ["m1", "m2"].map((id) => createLocatedMetalStub(id, home.id, playerId, { location: { kind: "cargo", shipId: hauler.id } })),
    bodies: [origin, destination, { ...origin, id: frontier.id, x: 50 }],
  }
  const orders = (
    [
      { type: "movement", shipId: hauler.id, destination: { kind: destination.kind, id: destination.id } },
      { type: "construction", buildingId: center.id, buildingType: "SHIPYARD", site: 3 },
      { type: "shipbuilding", buildingId: yard.id, shipType: "SCOUT" },
      { type: "colonization", shipId: colony.id },
    ] satisfies Order[]
  ).map((payload, i) => ({ ...scope, payload, id: OrderIdSchema.parse("00000000-0000-4000-8000-00000000000" + (i + 1)) }))
  return { facts, home, frontier, center, yard, trade, hauler, colony, destination, origin, orders }
}

function permutations<T>(values: readonly T[]): T[][] {
  return values.length === 0
    ? [[]]
    : values.flatMap((value, i) => permutations(values.filter((_, j) => j !== i)).map((rest) => [value, ...rest]))
}

describe("turn planning", () => {
  it("should meet PLAN-0001 Compatible submissions produce the same reservations and effects in every order", () => {
    // Arrange
    const { facts, orders } = scenario()
    const expected = planTurn(facts, orders)
    // Act & Assert
    for (const sequence of permutations(orders)) {
      const accepted: typeof orders = []
      for (const order of sequence) {
        const result = planTurn(facts, accepted).evaluate(order.payload)
        const expectedEntry = expected.accepted.find((entry) => entry.order.id === order.id)
        Assert.isDefined(expectedEntry)
        expect(result).toStrictEqual(Result.Success({ effects: expectedEntry.effects, reservations: expectedEntry.reservations }))
        accepted.push(order)
      }
      expect(planTurn(facts, accepted).accepted).toStrictEqual(expected.accepted)
      expect(planTurn(facts, accepted).available).toBe("34.75")
    }
  })

  it("should meet PLAN-0002 Canceling releases only the order's credit, actor and hex reservations", () => {
    // Arrange
    const { facts, orders, center, trade, yard } = scenario()
    const definitions: BuildingDefinitions = {
      ...BUILDING_DEFINITIONS,
      TRADE_CENTER: { ...BUILDING_DEFINITIONS.TRADE_CENTER, actions: [BUILDING_ACTIONS.construction] },
    }
    const construction = { type: "construction", buildingId: trade.id, site: 3, buildingType: "SHIPYARD" } as const
    const production = { type: "shipbuilding", buildingId: yard.id, shipType: "SCOUT" } as const
    // Act
    const before = planTurn(facts, orders, definitions)
    const after = planTurn(
      facts,
      orders.filter((order) => order.payload.type !== "construction"),
      definitions,
    )
    // Assert
    expect(before.evaluate(construction)).toStrictEqual(Result.Failure("SITE_RESERVED"))
    expect(before.evaluate({ ...construction, buildingId: center.id, site: 4 })).toStrictEqual(Result.Failure("BUILDING_RESERVED"))
    expect(before.evaluate({ ...construction, site: 4 })).toStrictEqual(Result.Failure("INSUFFICIENT_CREDITS"))
    expect(after.available).toBe("74.75")
    expect(after.constructionChoices(trade.id, { buildingType: "SHIPYARD" }).sites).toStrictEqual([3, 4])
    expect(after.buildingActions(center.id)).toStrictEqual([BUILDING_ACTIONS.construction])
    expect(after.evaluate(production)).toStrictEqual(Result.Failure("BUILDING_RESERVED"))
  })

  it("should meet PLAN-0003 Pending production, arrival, ownership and income cannot fund or enable another action", () => {
    // Arrange
    const { facts, orders, hauler, frontier, home, colony, yard, origin } = scenario()
    const move = { type: "movement", shipId: colony.id, destination: { kind: "planet", id: home.id } } as const
    const nextYard = createBuildingStub({ planetId: home.id, type: "SHIPYARD", site: 3 })
    const nextShip = { ...hauler, id: ShipIdSchema.parse("new-scout"), type: "SCOUT", cargoMasses: [] } as const
    const acquired = createBuildingStub({ planetId: frontier.id })
    const route = quoteTravel(origin, { ...origin, id: frontier.id, x: 5 }, SHIP_TEMPLATES.COLONY_SHIP, [])
    const approaching = planTurn({ ...facts, ships: [{ ...colony, planetId: null, trip: { route, completedTurns: 1 } }] }, [])
    const arrived = planTurn({ ...facts, turn: facts.turn + 1, ships: [colony] }, [])
    const plan = planTurn(facts, orders)
    const next = planTurn(
      {
        ...facts,
        turn: facts.turn + 1,
        planets: [home, { ...frontier, ownerPlayerId: facts.playerId }],
        ships: [hauler, nextShip],
        buildings: [...facts.buildings, nextYard, acquired],
      },
      orders,
    )
    // Act & Assert
    expect(plan.shipbuildingChoices(nextYard.id)).toStrictEqual([])
    expect(plan.movementDestinations(nextShip.id)).toStrictEqual([])
    expect(plan.evaluate({ type: "colonization", shipId: hauler.id })).toStrictEqual(Result.Failure("CLAIM_UNAVAILABLE"))
    expect(plan.evaluate(move)).toStrictEqual(Result.Failure("SHIP_RESERVED"))
    const withIncome = planTurn({ ...facts, balance: "14.999" }, [])
    expect(withIncome.shipbuildingChoices(yard.id)).toStrictEqual([])
    expect(plan.buildingActions(acquired.id)).toStrictEqual([])
    expect(next.shipbuildingChoices(nextYard.id)).toContain("SCOUT")
    expect(next.movementDestinations(nextShip.id)).toContainEqual({ kind: "star", id: "sun" })
    expect(next.buildingActions(acquired.id)).toStrictEqual([BUILDING_ACTIONS.construction])
    expect(approaching.colonizationChoices(frontier.id)).toStrictEqual([])
    expect(arrived.colonizationChoices(frontier.id)).toStrictEqual([colony.id])
  })

  it("should meet PLAN-0004 Ship-first and destination-first movement preview the loaded first segment used by settlement", () => {
    // Arrange
    const { facts, hauler, destination, origin } = scenario()
    const plan = planTurn({ ...facts, balance: "10.25" }, [])
    const speed = Math.sqrt(64 / 6)
    const route = { origin, destination, speed, turns: 4, distance: 10.25, cost: 10.25 }
    const trip = { route, completedTurns: 1 }
    // Act
    const [choice] = plan.movementDestinations(hauler.id)
    Assert.isDefined(choice)
    const order = { type: "movement", shipId: hauler.id, destination: choice } as const
    const evaluated = plan.evaluate(order)
    const resolved = advanceShips({
      planets: [],
      shipMoves: [{ shipId: hauler.id, playerId: facts.playerId, completedTurns: 0, route, cargoIds: [] }],
    })
    // Assert
    expect(choice).toStrictEqual({ kind: "star", id: destination.id })
    const submission = { gameId: facts.gameId, turn: facts.turn, payload: order }
    expect(SubmitOrderSchema.parse(submission)).toStrictEqual(submission)
    expect(plan.shipsForDestination(destination)).toStrictEqual([hauler.id])
    expect(planTurn({ ...facts, balance: "10.249999999999999999" }, []).evaluate(order)).toStrictEqual(
      Result.Failure("INSUFFICIENT_CREDITS"),
    )
    expect(evaluated).toStrictEqual(
      Result.Success({
        reservations: { shipId: hauler.id, cost: 10.25 },
        effects: [
          {
            type: "depart",
            shipId: hauler.id,
            route,
            segment: { start: { x: 0, y: 0 }, end: { x: speed, y: 0 }, trip, station: null, segmentDistance: speed },
          },
          { type: "chargeCredits", playerId: facts.playerId, amount: 10.25 },
        ],
      }),
    )
    expect(resolved.shipUpdates).toStrictEqual([{ shipId: hauler.id, trip, station: null, segmentDistance: speed }])
  })

  it("should meet PLAN-0005 Another building can grant production and restrict eligible ships", () => {
    // Arrange
    const { facts, trade, home, center } = scenario()
    const shipbuilding = { type: "shipbuilding", shipTypes: ["SCOUT"] } as const
    const definitions = {
      ...BUILDING_DEFINITIONS,
      TRADE_CENTER: { ...BUILDING_DEFINITIONS.TRADE_CENTER, actions: [shipbuilding, BUILDING_ACTIONS.refining] },
    }
    const candidate = { type: "shipbuilding", buildingId: trade.id, shipType: "TRANSPORT" } as const
    // Act
    const plan = planTurn(facts, [], definitions)
    // Assert
    expect(plan.buildingActions(trade.id)).toStrictEqual([
      shipbuilding,
      { type: "refining", recipe: { input: "METAL", inputCount: 4, output: "ALLOY" } },
    ])
    expect(plan.shipbuildingChoices(trade.id)).toStrictEqual(["SCOUT"])
    expect(plan.evaluate(candidate)).toStrictEqual(Result.Failure("CHOICE_UNAVAILABLE"))
    expect(plan.evaluate({ ...candidate, shipType: "SCOUT" })).toStrictEqual(
      Result.Success({
        reservations: { cost: 15, buildingId: trade.id },
        effects: [
          { type: "launchShip", planetId: home.id, shipType: "SCOUT", playerId: facts.playerId },
          { type: "chargeCredits", amount: 15, playerId: facts.playerId },
        ],
      }),
    )
    expect(plan.constructionChoices(center.id, { site: 0 }).buildingTypes).toStrictEqual([])
  })

  it("should meet PLAN-0006 All winning colonization effects share one planet claim", () => {
    // Arrange
    const { facts, frontier, colony, orders } = scenario()
    const claim = { type: "planet", planetId: frontier.id }
    const site = { planetId: frontier.id, site: 0 }
    const otherShip = { ...colony, id: ShipIdSchema.parse("C-2") }
    // Act
    const plan = planTurn(facts, [])
    const samePlanet = planTurn(
      { ...facts, ships: [...facts.ships, otherShip] },
      orders.filter((order) => order.payload.type === "colonization"),
    )
    // Assert
    expect(plan.colonizationChoices(frontier.id)).toStrictEqual([colony.id])
    expect(plan.shipActions(colony.id)).toStrictEqual(["movement", "colonization"])
    expect(plan.evaluate({ type: "colonization", shipId: colony.id })).toStrictEqual(
      Result.Success({
        reservations: { shipId: colony.id, cost: 0, site },
        effects: [
          { type: "consumeShip", shipId: colony.id, claim },
          { type: "settlePlanet", planetId: frontier.id, playerId: facts.playerId, claim },
          { type: "placeBuilding", ...site, buildingType: "COMMAND_CENTER", claim },
        ],
      }),
    )
    expect(samePlanet.evaluate({ type: "colonization", shipId: otherShip.id })).toStrictEqual(Result.Failure("SITE_RESERVED"))
  })

  it("should meet PLAN-0007 Other games, turns and players cannot change a player's planning result", () => {
    // Arrange
    const { facts, orders } = scenario()
    const otherPlayer = createPlayerStub({ id: "00000000-0000-4000-8000-000000000099" })
    const foreign = orders.flatMap((order) => [
      { ...order, playerId: otherPlayer.id },
      { ...order, turn: facts.turn - 1 },
      { ...order, gameId: GameIdSchema.parse(2) },
    ])
    // Act
    const plan = planTurn(facts, foreign)
    // Assert
    expect(plan.accepted).toStrictEqual([])
    expect(plan.available).toBe(facts.balance)
  })
})
