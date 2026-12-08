import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/Ship.ts"
import type { TravelBody } from "#shared/domain/world/ships/travel.ts"
import { createLocatedMetalStub } from "#shared/domain/world/warehouse.stub.ts"
import { BUILDING_ACTIONS, BUILDING_DEFINITIONS, type BuildingDefinitions } from "#shared/game-rules/buildingDefinitions.ts"
import { OrderIdSchema, SubmitOrderSchema, type Order, type AcceptedOrder } from "#shared/game-rules/Order.ts"
import type { OrderFacts } from "#shared/game-rules/orderRules.ts"
import { SHIP_TEMPLATES } from "#shared/game-rules/shipDefinitions.ts"
import { quoteTravel } from "#shared/game-rules/travel.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "#shared/turn-resolution/resolveTurn.ts"
import { acceptedOrder, createTurnStateStub } from "#shared/turn-resolution/TurnState.stub.ts"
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
  it("should meet TR-0022 An uncontested accepted order settles with its previewed price and effects. Adding, removing or reordering compatible orders preserves those effects and the identities of ships and buildings created by that order.", () => {
    // Arrange
    const { facts, home, frontier, hauler, orders } = scenario()
    const { playerId } = facts
    const refinery = createBuildingStub({ type: "REFINERY", planetId: home.id, site: 4 })
    const loadShip = { ...hauler, id: ShipIdSchema.parse("load") }
    const unloadShip = { ...hauler, id: ShipIdSchema.parse("unload") }
    const metal = (id: string): ReturnType<typeof createLocatedMetalStub> => createLocatedMetalStub(id, home.id, playerId)
    const outbound = { ...metal("deliver"), location: { kind: "cargo", shipId: unloadShip.id } as const }
    const pickup = { ...metal("pickup"), ownerPlayerId: null },
      release = metal("release")
    const inputs = ["a", "b", "c", "d"].map(metal)
    const state = createTurnStateStub({
      ...facts,
      planets: [home, frontier],
      players: [{ id: playerId, balance: facts.balance }],
      buildings: [...facts.buildings, refinery],
      ships: [...facts.ships, loadShip, unloadShip],
      items: [...facts.items, outbound, pickup, release, ...inputs],
    })
    const inventory = (
      [
        { type: "load", shipId: loadShip.id, itemIds: [pickup.id] },
        { type: "unload", shipId: unloadShip.id, output: "public", itemIds: [outbound.id] },
        { type: "release", planetId: home.id, itemIds: [release.id] },
        { type: "refining", buildingId: refinery.id, output: "owner", itemIds: inputs.map((item) => item.id).toReversed() },
      ] satisfies Order[]
    ).map((payload, i) => acceptedOrder(playerId, facts.turn, 5 + i, payload))
    const all = [...orders, ...inventory]
    const playerFacts = { ...state, playerId, balance: facts.balance }
    // Act
    const expected = resolveTurn({ ...state, orders: all }, createSeededRng())
    const previews = planTurn(playerFacts, all).accepted
    // Assert
    for (const permutation of permutations(orders)) {
      expect(resolveTurn({ ...state, orders: [...inventory.toReversed(), ...permutation] }, createSeededRng())).toStrictEqual(expected)
    }
    expect(expected.creditChanges.get(playerId)).toBe("-55.25")
    expect(previews).toHaveLength(8)
    for (const entry of previews) {
      const solo = resolveTurn({ ...state, orders: [entry.order] }, createSeededRng())
      const preview = planTurn(playerFacts, []).evaluate(entry.order.payload)
      expect(preview).toStrictEqual(Result.Success({ reservations: entry.reservations, effects: entry.effects }))
      expect(solo.creditChanges.get(playerId)).toBe(String(10 - entry.reservations.cost))
      const effects = entry.effects
      const charges = effects.filter((e) => e.type === "chargeCredits")
      expect(charges.reduce((sum, e) => sum + e.amount, 0)).toBe(entry.reservations.cost)
      expect(charges.every((e) => e.playerId === playerId)).toBe(true)
      expect(solo.inventoryEffects).toStrictEqual(effects.filter((e) => ["transferItem", "refineItems"].includes(e.type)))
      expect(solo.shipUpdates).toStrictEqual(
        effects
          .filter((e) => e.type === "depart")
          .map(({ shipId, segment: { trip, station, segmentDistance } }) => ({ shipId, trip, station, segmentDistance })),
      )
      expect(solo.buildingsToPlace).toStrictEqual(
        effects
          .filter((e) => e.type === "placeBuilding")
          .map((e) => ({ id: entry.order.id, type: e.buildingType, planetId: e.planetId, site: e.site })),
      )
      expect(solo.shipsToLaunch).toMatchObject(
        effects.filter((e) => e.type === "launchShip").map((e) => ({ type: e.shipType, ownerPlayerId: e.playerId, planetId: e.planetId })),
      )
      expect(solo.settledPlanets).toStrictEqual(
        effects.filter((e) => e.type === "settlePlanet").map((e) => ({ planetId: e.planetId, playerId: e.playerId })),
      )
      expect(solo.consumedShips).toStrictEqual(
        effects.filter((e) => e.type === "consumeShip").map((e) => ({ shipId: e.shipId, playerId, planetId: e.claim.planetId })),
      )
      for (const key of [
        "inventoryEffects",
        "shipUpdates",
        "buildingsToPlace",
        "shipsToLaunch",
        "settledPlanets",
        "consumedShips",
      ] as const) {
        for (const applied of solo[key]) {
          expect(expected[key]).toContainEqual(applied)
        }
      }
    }
  })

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
    const { facts, hauler, destination, origin, home, frontier, orders } = scenario()
    const plan = planTurn({ ...facts, balance: "10.25" }, [])
    const speed = Math.sqrt(64 / 6)
    const route = { origin, destination, speed, turns: 4, distance: 10.25, cost: 10.25 }
    const trip = { route, completedTurns: 1 }
    // Act
    const [choice] = plan.movementDestinations(hauler.id)
    Assert.isDefined(choice)
    const order = { type: "movement", shipId: hauler.id, destination: choice } as const
    const evaluated = plan.evaluate(order)
    const movement = orders.find((o) => o.payload.type === "movement")
    Assert.isDefined(movement)
    const resolved = resolveTurn(
      createTurnStateStub({
        ...facts,
        planets: [home, frontier],
        players: [{ id: facts.playerId, balance: "10.25" }],
        orders: [{ ...movement, payload: order }],
      }),
      createSeededRng(),
    )
    // Assert
    expect(choice).toStrictEqual({ kind: "star", id: destination.id })
    const submission = { gameId: facts.gameId, turn: facts.turn, payload: order }
    expect(SubmitOrderSchema.parse(submission)).toStrictEqual(submission)
    expect(plan.shipsForDestination(destination)).toStrictEqual([hauler.id])
    const shortByOneFraction = planTurn({ ...facts, balance: "10.249999999999999999" }, [])
    expect(shortByOneFraction.evaluate(order)).toStrictEqual(Result.Failure("INSUFFICIENT_CREDITS"))
    expect(shortByOneFraction.previewDraft(order)).toMatchObject({
      reservations: { cost: 10.25 },
      affordable: false,
      remaining: "-1e-18",
    })
    expect(plan.previewDraft(order)).toMatchObject({ affordable: true, remaining: "0" })
    expect(planTurn(facts, [movement]).previewDraft(order)).toBeUndefined()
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
          { type: "launchShip", buildingId: trade.id, planetId: home.id, shipType: "SCOUT", playerId: facts.playerId },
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
