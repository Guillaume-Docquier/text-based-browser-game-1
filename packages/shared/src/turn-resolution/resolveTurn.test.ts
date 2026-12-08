import { Assert, Range } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { assert, integer, property, uuid } from "fast-check"
import { describe, expect, it } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/Building.ts"
import { ItemIdSchema } from "#shared/domain/world/Item.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ShipIdSchema, ShipSchema } from "#shared/domain/world/ships/Ship.ts"
import type { TravelBody } from "#shared/domain/world/ships/travel.ts"
import { SUN_ID } from "#shared/domain/world/Sol.ts"
import { createLocatedMetalStub } from "#shared/domain/world/warehouse.stub.ts"
import { SHIP_TEMPLATES } from "#shared/game-rules/shipDefinitions.ts"
import { quoteTravel } from "#shared/game-rules/travel.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "#shared/turn-resolution/resolveTurn.ts"
import { acceptedOrder, arrangeJourneys, createTurnStateStub } from "./TurnState.stub.ts"

describe("resolveTurn", () => {
  it("TR-0009 When one or more valid claims remain for an unowned planet at resolution, choose one winning ship with a seeded fair draw independent of submission order. Consume only that ship and leave each unsuccessful ship stationed there.", () => {
    assert(
      property(integer(), integer({ min: 2, max: 16 }), (seed, count) => {
        // Arrange
        const players = Array.from({ length: count }, (_, i) => ({
          id: PlayerIdSchema.parse("00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0")),
          balance: "100",
        }))
        const planets = ["A", "B", "C"].map((id) => createPlanetStub({ id }))
        const contenders = [players, players.slice(0, 1), players]
        const claims = contenders.flatMap((group, p) =>
          group.map(({ id: playerId }, i) => {
            const planet = planets[p]
            Assert.isDefined(planet)
            const ship = ShipSchema.parse({
              id: planet.id + "-" + i,
              type: "COLONY_SHIP",
              ownerPlayerId: playerId,
              planetId: planet.id,
              starId: null,
              trip: null,
            })
            const order = acceptedOrder(playerId, 4, p * 100 + i + 1, { type: "colonization", shipId: ship.id })
            return { ship, order, planet }
          }),
        )
        const state = createTurnStateStub({
          turn: 4,
          players,
          planets,
          ships: claims.map((c) => c.ship),
          orders: claims.map((c) => c.order),
        })
        const oracle = createSeededRng(seed),
          rng = createSeededRng(seed),
          replay = createSeededRng(seed)
        const draw = (): number => oracle.int(Range.integer({ min: 0, max: count - 1 }))
        const winnerIndices = [draw(), 0, draw()]
        const expected = planets.map((planet, i) => {
          const candidates = claims.filter((c) => c.planet.id === planet.id)
          const index = winnerIndices[i]
          Assert.isDefined(index)
          const winner = candidates[index]
          Assert.isDefined(winner)
          return winner
        })
        // Act
        const result = resolveTurn(state, rng)
        const reversed = resolveTurn(
          {
            ...structuredClone(state),
            orders: state.orders.toReversed(),
            players: players.toReversed(),
            ships: state.ships.toReversed(),
            planets: planets.toReversed(),
          },
          replay,
        )
        // Assert
        expect(result.settledPlanets).toStrictEqual(expected.map((c) => ({ planetId: c.planet.id, playerId: c.order.playerId })))
        expect(result.consumedShips).toStrictEqual(
          expected.map((c) => ({ planetId: c.planet.id, playerId: c.order.playerId, shipId: c.ship.id })),
        )
        expect(result.buildingsToPlace).toStrictEqual(
          expected.map((c) => ({ id: c.order.id, planetId: c.planet.id, type: "COMMAND_CENTER", site: 0 })),
        )
        expect(rng.getState()).toStrictEqual(oracle.getState())
        expect(replay.getState()).toStrictEqual(oracle.getState())
        expect(reversed).toStrictEqual(result)
      }),
    )
  })

  it("TR-0001 When a turn has no eligible automatic effects, trips in progress or submitted orders, resolving it preserves the supplied game state.", () => {
    assert(
      property(integer({ min: 1, max: 100 }), uuid({ version: 4 }), uuid({ version: 4 }), (turn, playerId, planetId) => {
        // Arrange
        const state = createTurnStateStub({
          turn,
          players: [{ id: typedParse(PlayerIdSchema, playerId), balance: "1000" }],
          planets: [createPlanetStub({ id: planetId, ownerPlayerId: playerId })],
        })
        const before = structuredClone(state)

        // Act
        const result = resolveTurn(state, createSeededRng())

        // Assert
        expect(state).toStrictEqual(before)
        expect(result.creditChanges.size).toBe(0)
      }),
    )
  })

  it("TR-0002 Resolving an empty turn preserves the random generator state.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const state = createTurnStateStub({
          turn: 1,
        })
        const rng = createSeededRng(seed)
        const before = rng.getState()

        // Act
        resolveTurn(state, rng)

        // Assert
        expect(rng.getState()).toStrictEqual(before)
      }),
    )
  })

  it("TR-0003 When a turn resolves, each trade center present at turn start earns 10 credits for its planet’s owner, added once to that player’s global credit balance.", () => {
    assert(
      property(integer({ min: 1, max: 16 }), integer({ min: 1, max: 16 }), integer(), (extraCenters, otherCenters, seed) => {
        // Arrange
        const first = typedParse(PlayerIdSchema, "9985190a-8097-4981-a5df-a83e06acbd53")
        const second = typedParse(PlayerIdSchema, "41139bae-1ebb-4022-a9b5-e8841bd5ab23")
        const home = createPlanetStub({ id: "home", ownerPlayerId: first })
        const colony = createPlanetStub({ id: "colony", ownerPlayerId: first })
        const other = createPlanetStub({ id: "other", ownerPlayerId: second })
        const unowned = createPlanetStub({ id: "unowned" })
        const absent = createPlanetStub({ id: "absent", ownerPlayerId: first })
        const state = createTurnStateStub({
          turn: 3,
          players: [
            { id: first, balance: "1000" },
            { id: second, balance: "1000" },
          ],
          planets: [other, unowned, home, colony],
          buildings: [
            createBuildingStub({ type: BuildingType.TRADE_CENTER, planetId: home.id }),
            createBuildingStub({ type: BuildingType.COMMAND_CENTER, planetId: home.id }),
            createBuildingStub({ type: BuildingType.TRADE_CENTER, planetId: unowned.id }),
            createBuildingStub({ type: BuildingType.TRADE_CENTER, planetId: absent.id }),
            ...Array.from({ length: extraCenters }, () => createBuildingStub({ type: BuildingType.TRADE_CENTER, planetId: colony.id })),
            ...Array.from({ length: otherCenters }, () => createBuildingStub({ type: BuildingType.TRADE_CENTER, planetId: other.id })),
          ],
        })
        const snapshot = structuredClone(state)

        // Act
        const result = resolveTurn(state, createSeededRng(seed))
        const replay = resolveTurn({ ...snapshot, buildings: snapshot.buildings.toReversed() }, createSeededRng(seed))

        // Assert
        expect(result.creditChanges).toStrictEqual(
          new Map([
            [first, String(10 * (1 + extraCenters))],
            [second, String(10 * otherCenters)],
          ]),
        )
        expect(replay).toStrictEqual(result)
        expect(state).toStrictEqual(snapshot)
      }),
    )
  })

  it("TR-0005 When the turn resolves, construct each still-submitted building once at its chosen hex and charge its owner once. It first provides its capability on the next turn.", () => {
    assert(
      property(integer({ min: 1, max: 9 }), integer(), (site, seed) => {
        // Arrange
        const playerId = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
        const planet = createPlanetStub({ ownerPlayerId: playerId, area: site + 1 })
        const center = createBuildingStub({ planetId: planet.id })
        const order = acceptedOrder(playerId, 3, 1, { type: "construction", buildingId: center.id, site, buildingType: "TRADE_CENTER" })
        const state = createTurnStateStub({
          turn: 3,
          players: [{ id: playerId, balance: "100" }],
          planets: [planet],
          buildings: [center],
          orders: [order],
        })
        const before = structuredClone(state)
        // Act
        const result = resolveTurn(state, createSeededRng(seed))
        const next = resolveTurn({ ...state, turn: 4, buildings: [center, ...result.buildingsToPlace] }, createSeededRng(seed))
        // Assert
        expect(result.buildingsToPlace).toStrictEqual([{ id: order.id, type: "TRADE_CENTER", planetId: planet.id, site }])
        expect(result.creditChanges.get(playerId)).toBe("-30")
        expect(next.creditChanges.get(playerId)).toBe("10")
        expect(next.buildingsToPlace).toStrictEqual([])
        expect(state).toStrictEqual(before)
      }),
    )
  })

  it("TR-0006 When a turn resolves a submitted move, charge the full price once and travel the first segment during that turn. Each subsequent turn travels up to the departure speed on the same direct route and stops at the destination on the final segment.", () => {
    assert(
      property(integer({ min: 1, max: 60 }), integer(), (tenths, seed) => {
        // Arrange
        const playerId = typedParse(PlayerIdSchema, "9985190a-8097-4981-a5df-a83e06acbd53")
        const shipId = ShipIdSchema.parse("T-01")
        const origin: TravelBody = { kind: "planet", id: "home", name: "Home", coordinates: "01:01:01", x: 1, y: 2 }
        const destination: TravelBody = {
          kind: "star",
          id: "sun",
          name: "Sun",
          coordinates: "08:06",
          x: origin.x + tenths / 10,
          y: origin.y + 0.25,
        }
        const route = quoteTravel(origin, destination, SHIP_TEMPLATES.TRANSPORT, [])
        const enRoute = Array.from({ length: route.turns - 1 }, (_, step) => ({
          shipId,
          station: null,
          trip: { route, completedTurns: step + 1 },
        }))
        const expectedUpdates = [...enRoute, { shipId, station: { kind: "star", id: "sun" }, trip: null }]
        const charges = [new Map([[playerId, String(-route.cost)]]), ...enRoute.map(() => new Map())]
        let traveled = 0
        for (let step = 0; step < route.turns; step++) {
          const state = createTurnStateStub({
            players: [{ id: playerId, balance: "1000" }],
            ...arrangeJourneys(step + 1, [{ cargoIds: [], playerId, shipId, route, completedTurns: step }]),
          })
          const before = structuredClone(state)
          // Act
          const result = resolveTurn(state, createSeededRng(seed))
          const replay = resolveTurn(before, createSeededRng(seed))
          // Assert
          expect(replay).toStrictEqual(result)
          expect(state).toStrictEqual(before)
          const expectedDistance = Math.min(route.speed, route.distance - traveled)
          expect(result.shipUpdates).toHaveLength(1)
          const [updated] = result.shipUpdates
          const expected = expectedUpdates[step]
          Assert.isDefined(expected)
          expect(updated).toMatchObject(expected)
          expect(updated?.segmentDistance).toBeCloseTo(expectedDistance, 13)
          traveled += expectedDistance
          expect(result.creditChanges).toStrictEqual(charges[step])
        }
        expect(traveled).toBeCloseTo(route.distance, 13)
      }),
    )
  })

  it("TR-0008 When a valid shipbuild resolves, charge its owner once and station one individually selectable empty ship of the ordered type at that yard’s planet. The ship first accepts an order on the next turn.", () => {
    assert(
      property(integer({ min: 1, max: 100 }), integer(), (turn, seed) => {
        // Arrange
        const alice = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
        const bob = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000002")
        const home = createPlanetStub({ id: "home", ownerPlayerId: alice, area: 6 }),
          colony = createPlanetStub({ id: "colony", ownerPlayerId: alice, area: 4 }),
          rival = createPlanetStub({ id: "rival", ownerPlayerId: bob, area: 4 })
        const colonies = [
          [rival, bob, "COLONY_SHIP"],
          [home, alice, "SCOUT"],
          [colony, alice, "TRANSPORT"],
        ] as const
        const yards = colonies.map(([planet, playerId, type], i) => ({
          yard: createBuildingStub({
            planetId: planet.id,
            id: `00000000-0000-4000-8000-00000000000${i + 1}`,
            site: 2,
            type: BuildingType.SHIPYARD,
          }),
          playerId,
          type,
        }))
        const orders = yards.map(({ yard, playerId, type }, i) =>
          acceptedOrder(playerId, turn, i + 1, { type: "shipbuilding", buildingId: yard.id, shipType: type }),
        )
        const state = createTurnStateStub({
          turn,
          players: [
            { id: bob, balance: "1000" },
            { id: alice, balance: "1000" },
          ],
          orders,
          planets: [home, colony, rival],
          buildings: [
            ...yards.map(({ yard }) => yard).toReversed(),
            createBuildingStub({ type: "COMMAND_CENTER", planetId: home.id, site: 0, id: "00000000-0000-4000-8000-000000000000" }),
          ],
        })
        // Act
        const result = resolveTurn(state, createSeededRng(seed))
        const own = resolveTurn({ ...state, orders: orders.filter((o) => o.playerId === alice).toReversed() }, createSeededRng(seed))
        // Assert
        expect(result.creditChanges).toStrictEqual(
          new Map([
            [alice, "-40"],
            [bob, "-35"],
          ]),
        )
        expect(result.shipsToLaunch).toStrictEqual([
          { id: `S-1-${turn}-1`, ownerPlayerId: alice, type: "SCOUT", planetId: home.id },
          { id: `T-1-${turn}-2`, ownerPlayerId: alice, type: "TRANSPORT", planetId: colony.id },
          { id: `C-2-${turn}-1`, ownerPlayerId: bob, type: "COLONY_SHIP", planetId: rival.id },
        ])
        expect(own.shipsToLaunch).toStrictEqual(result.shipsToLaunch.slice(0, 2))
        const lateYard = orders.at(-1)
        Assert.isDefined(lateYard)
        const single = resolveTurn({ ...state, orders: [lateYard] }, createSeededRng(seed))
        expect(single.shipsToLaunch).toStrictEqual([result.shipsToLaunch[1]])
        expect(
          resolveTurn(
            { ...state, buildings: state.buildings.toReversed(), players: state.players.toReversed(), orders: orders.toReversed() },
            createSeededRng(seed),
          ),
        ).toStrictEqual(result)
      }),
    )
  })

  it("TR-0007 When the ship’s departure load changes its travel distance, use the actual segment traveled with that load. Every ship type retains the same 1.5 LY survey radius and the final segment stops at the destination.", () => {
    assert(
      property(integer(), integer({ min: -50, max: 50 }), integer({ min: -50, max: 50 }), (seed, x, y) => {
        // Arrange
        const alice = typedParse(PlayerIdSchema, "00000000-0000-4000-8000-000000000001")
        const bob = typedParse(PlayerIdSchema, "00000000-0000-4000-8000-000000000002")
        const origin: TravelBody = { kind: "planet", id: "home", name: "Home", coordinates: "40:20:10", x, y }
        const destination: TravelBody = { ...origin, kind: "star", id: "target", name: "Target", coordinates: "40:30", x: x + 10 }
        const light = quoteTravel(origin, destination, SHIP_TEMPLATES.SCOUT, [])
        const loaded = quoteTravel(origin, destination, SHIP_TEMPLATES.SCOUT, [1])
        const mid = createPlanetStub({ id: "mid", x: x + 6, y: y + 1.5 })
        const overlap = createPlanetStub({ id: "overlap", x: x + 8, y: y + 1.5 })
        const pointEdge = createPlanetStub({ id: "point-edge", x: x - 1.5, y })
        const far = createPlanetStub({ id: "far", x: x + 11.5, y })
        const past = createPlanetStub({ id: "past", x: x + 11.50001, y })
        const early = createPlanetStub({ id: "early", x: x + 2, y: y + 1.5 })
        const other = createPlanetStub({ id: "other", x: x + 40, y: y + 20 })
        const routeB = quoteTravel(
          { ...origin, id: "remote", x: x + 40, y: y + 20 },
          { ...destination, id: "remote-target", x: x + 42, y: y + 20 },
          SHIP_TEMPLATES.COLONY_SHIP,
          [],
        )
        const shipId = ShipIdSchema.parse("S-01"),
          second = ShipIdSchema.parse("C-02"),
          third = ShipIdSchema.parse("S-03")
        const state = createTurnStateStub({
          players: [
            { id: alice, balance: "1000" },
            { id: bob, balance: "1000" },
          ],
          planets: [early, mid, overlap, far, past, other],
          ...arrangeJourneys(2, [
            { type: "SCOUT", cargoIds: [], playerId: alice, shipId, route: light, completedTurns: 0 },
            { type: "COLONY_SHIP", cargoIds: [], playerId: bob, shipId: second, route: routeB, completedTurns: 0 },
            { type: "SCOUT", cargoIds: [], playerId: alice, shipId: third, route: light, completedTurns: 1 },
          ]),
        })
        // Act
        const result = resolveTurn(state, createSeededRng(seed))
        const slow = resolveTurn(
          {
            ...state,
            ...arrangeJourneys(2, [
              { type: "SCOUT", cargoIds: [ItemIdSchema.parse("metal")], shipId, playerId: alice, route: loaded, completedTurns: 0 },
            ]),
          },
          createSeededRng(seed),
        )
        const arrival = resolveTurn(
          { ...state, ...arrangeJourneys(2, [{ type: "SCOUT", cargoIds: [], playerId: alice, shipId, route: light, completedTurns: 1 }]) },
          createSeededRng(seed),
        )
        // Assert
        expect(resolveTurn(structuredClone(state), createSeededRng(seed))).toStrictEqual(result)
        expect(result.surveyedPlanets).toStrictEqual(
          new Map([
            [alice, new Set([early.id, mid.id, overlap.id, far.id])],
            [bob, new Set([other.id])],
          ]),
        )
        expect(slow.surveyedPlanets.get(alice)).toStrictEqual(new Set([early.id]))
        expect(arrival.surveyedPlanets.get(alice)).toStrictEqual(new Set([overlap.id, far.id]))
        const colocated = quoteTravel(origin, { ...destination, x, y }, SHIP_TEMPLATES.TRANSPORT, [])
        const stationary = resolveTurn(
          {
            ...state,
            planets: [pointEdge, early],
            ...arrangeJourneys(2, [{ cargoIds: [], playerId: alice, shipId, route: colocated, completedTurns: 0 }]),
          },
          createSeededRng(seed),
        )
        expect(stationary.surveyedPlanets.get(alice)).toStrictEqual(new Set([pointEdge.id]))
      }),
    )
  })

  it("TR-0004 When trade-center income is the only effect of a turn, resolution preserves the random generator state.", () => {
    assert(
      property(integer(), uuid({ version: 4 }), (seed, id) => {
        // Arrange
        const player = typedParse(PlayerIdSchema, id)
        const home = createPlanetStub({ id: "home", ownerPlayerId: player })
        const state = createTurnStateStub({
          turn: 1,
          players: [{ id: player, balance: "1000" }],
          planets: [home],
          buildings: [createBuildingStub({ type: BuildingType.TRADE_CENTER, planetId: home.id })],
        })
        const rng = createSeededRng(seed)
        const before = rng.getState()

        // Act
        const result = resolveTurn(state, rng)

        // Assert
        expect(result.creditChanges.get(player)).toBe("10")
        expect(rng.getState()).toStrictEqual(before)
      }),
    )
  })

  it("TR-0010 When a claim succeeds, assign the winner as the planet’s sole owner and place one command center on its center hex. Its owner can first use the command center during the following turn.", () => {
    // Arrange
    const playerId = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
    const planet = createPlanetStub({ area: 3 })
    const ship = ShipSchema.parse({ id: "C", ownerPlayerId: playerId, type: "COLONY_SHIP", starId: null, planetId: planet.id, trip: null })
    const claim = acceptedOrder(playerId, 3, 1, { type: "colonization", shipId: ship.id })
    const center = createBuildingStub({ planetId: planet.id, id: claim.id })
    const build = acceptedOrder(playerId, 3, 2, { type: "construction", buildingId: center.id, site: 1, buildingType: "MINE" })
    const state = createTurnStateStub({
      turn: 3,
      players: [{ id: playerId, balance: "15" }],
      orders: [build, claim],
      planets: [planet],
      ships: [ship],
    })
    // Act
    const settled = resolveTurn(state, createSeededRng())
    const next = resolveTurn(
      {
        ...state,
        turn: 4,
        planets: [{ ...planet, ownerPlayerId: playerId }],
        buildings: settled.buildingsToPlace,
        ships: [],
        orders: [{ ...build, turn: 4 }],
      },
      createSeededRng(),
    )
    // Assert
    expect(settled.settledPlanets).toStrictEqual([{ planetId: planet.id, playerId }])
    expect(settled.consumedShips).toStrictEqual([{ planetId: planet.id, playerId, shipId: ship.id }])
    expect(settled.buildingsToPlace).toStrictEqual([center])
    expect(settled.creditChanges.size).toBe(0)
    expect(next.buildingsToPlace).toStrictEqual([{ id: build.id, type: "MINE", planetId: planet.id, site: 1 }])
    expect(next.creditChanges.get(playerId)).toBe("-15")
  })

  it("TR-0023 Resolve contested planets in planet ID order before contested public items in item ID order. Replaying the same closed turn with the same generator state yields the same awards and next generator state.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const players = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"].map((id) => ({
          id: PlayerIdSchema.parse(id),
          balance: "0",
        }))
        const [homePlayer] = players
        Assert.isDefined(homePlayer)
        const home = createPlanetStub({ ownerPlayerId: homePlayer.id }),
          frontier = createPlanetStub()
        const metal = createLocatedMetalStub("public", home.id, homePlayer.id, { ownerPlayerId: null })
        const ships = players.flatMap(({ id }, i) => [
          ShipSchema.parse({ type: "COLONY_SHIP", id: "C" + i, ownerPlayerId: id, planetId: frontier.id, starId: null, trip: null }),
          ShipSchema.parse({ type: "TRANSPORT", id: "T" + (2 - i), ownerPlayerId: id, planetId: home.id, starId: null, trip: null }),
        ])
        const claims = ships
          .filter((ship) => ship.type === "COLONY_SHIP")
          .map((ship, i) => acceptedOrder(ship.ownerPlayerId, 2, i + 1, { type: "colonization", shipId: ship.id }))
        const pickups = ships
          .filter((ship) => ship.type === "TRANSPORT")
          .map((ship, i) => acceptedOrder(ship.ownerPlayerId, 2, i + 3, { type: "load", shipId: ship.id, itemIds: [metal.id] }))
        const orders = [...claims, ...pickups]
        const oracle = createSeededRng(seed),
          rng = createSeededRng(seed),
          replay = createSeededRng(seed)
        const winner = players[oracle.int(Range.integer({ min: 0, max: 1 }))]
        const carrier = ships.filter((s) => s.type === "TRANSPORT").toSorted((a, b) => a.id.localeCompare(b.id))[
          oracle.int(Range.integer({ min: 0, max: 1 }))
        ]
        Assert.isDefined(carrier)
        const state = createTurnStateStub({ turn: 2, players, planets: [home, frontier], ships, orders, items: [metal] })
        // Act
        const result = resolveTurn(state, rng)
        const reverse = resolveTurn(
          { ...state, players: players.toReversed(), ships: ships.toReversed(), orders: orders.toReversed() },
          replay,
        )
        // Assert
        expect(result.settledPlanets[0]?.playerId).toBe(winner?.id)
        expect(result.inventoryEffects).toMatchObject([
          { type: "transferItem", itemId: metal.id, to: { kind: "cargo", shipId: carrier.id }, ownerPlayerId: carrier.ownerPlayerId },
        ])
        expect(reverse).toStrictEqual(result)
        expect(rng.getState()).toStrictEqual(oracle.getState())
        expect(replay.getState()).toStrictEqual(oracle.getState())
      }),
    )
  })

  it("TR-0024 When a turn closes, count Sun deliveries through that turn, including its new deliveries, against the swarm target. Resolve the match ending even if no orders were submitted.", () => {
    // Arrange
    const playerId = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
    const home = createPlanetStub()
    const ship = ShipSchema.parse({ id: "S", ownerPlayerId: playerId, type: "SCOUT", starId: SUN_ID, planetId: null, trip: null })
    const saved = (id: string, turn: number): ReturnType<typeof createLocatedMetalStub> =>
      createLocatedMetalStub(id, home.id, playerId, {
        location: { kind: "sun" },
        ownerPlayerId: null,
        delivery: { turn, playerId },
      })
    const historical = [saved("prior-1", 10), saved("prior-2", 99), saved("current", 100), saved("future", 101)]
    const undated = createLocatedMetalStub("undated", home.id, playerId, { location: { kind: "sun" }, ownerPlayerId: null })
    const metal = createLocatedMetalStub("cargo", home.id, playerId, { location: { kind: "cargo", shipId: ship.id } })
    const unload = acceptedOrder(playerId, 100, 1, { type: "unload", shipId: ship.id, itemIds: [metal.id], output: "public" })
    const state = createTurnStateStub({
      turn: 100,
      swarmTarget: 4,
      players: [{ id: playerId, balance: "0" }],
      ships: [ship],
      items: [...historical, undated, metal],
    })
    // Act & Assert
    expect(resolveTurn({ ...state, turn: 99 }, createSeededRng()).outcome).toBeNull()
    expect(resolveTurn(state, createSeededRng()).outcome).toBe("LOSS")
    expect(resolveTurn({ ...state, swarmTarget: 3 }, createSeededRng()).outcome).toBe("SUCCESS")
    expect(resolveTurn({ ...state, orders: [unload] }, createSeededRng()).outcome).toBe("SUCCESS")
    expect(resolveTurn({ ...state, swarmTarget: 5, orders: [unload] }, createSeededRng()).outcome).toBe("LOSS")
  })

  it("TR-0025 Only instructions for the resolving game and turn can change the world.", () => {
    // Arrange
    const playerId = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
    const planet = createPlanetStub({ ownerPlayerId: playerId, area: 4 })
    const yard = createBuildingStub({ type: "SHIPYARD", planetId: planet.id })
    const valid = acceptedOrder(playerId, 8, 3, { type: "shipbuilding", buildingId: yard.id, shipType: "SCOUT" })
    const older = acceptedOrder(playerId, 7, 1, { type: "shipbuilding", buildingId: yard.id, shipType: "TRANSPORT" })
    const foreign = {
      ...acceptedOrder(playerId, 8, 2, { type: "shipbuilding", buildingId: yard.id, shipType: "COLONY_SHIP" }),
      gameId: GameIdSchema.parse(2),
    }
    const state = createTurnStateStub({
      turn: 8,
      players: [{ id: playerId, balance: "50" }],
      planets: [planet],
      buildings: [yard],
      orders: [foreign, valid, older],
    })
    // Act
    const result = resolveTurn(state, createSeededRng())
    // Assert
    expect(result.shipsToLaunch).toStrictEqual([{ id: "S-1-8-1", ownerPlayerId: playerId, type: "SCOUT", planetId: planet.id }])
    expect(result.creditChanges.get(playerId)).toBe("-15")
  })

  it("TR-0026 When supplied instructions conflict, process them in accepted order ID order against the player's remaining turn-start credits and reservations. A skipped instruction uses neither.", () => {
    // Arrange
    const playerId = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
    const planet = createPlanetStub({ ownerPlayerId: playerId, area: 3 })
    const yard = (site: number): ReturnType<typeof createBuildingStub> =>
      createBuildingStub({ type: "SHIPYARD", id: "00000000-0000-4000-8000-00000000000" + site, planetId: planet.id, site })
    const first = yard(1),
      second = yard(2)
    const orders = [
      acceptedOrder(playerId, 8, 1, { type: "shipbuilding", buildingId: first.id, shipType: "SCOUT" }),
      acceptedOrder(playerId, 8, 2, { type: "shipbuilding", buildingId: first.id, shipType: "SCOUT" }),
      acceptedOrder(playerId, 8, 3, { type: "shipbuilding", buildingId: second.id, shipType: "TRANSPORT" }),
      acceptedOrder(playerId, 8, 4, { type: "shipbuilding", buildingId: second.id, shipType: "SCOUT" }),
    ]
    const state = createTurnStateStub({
      turn: 8,
      players: [{ id: playerId, balance: "30" }],
      planets: [planet],
      buildings: [first, second],
      orders,
    })
    // Act
    const result = resolveTurn(state, createSeededRng())
    const reversed = resolveTurn({ ...state, orders: orders.toReversed() }, createSeededRng())
    // Assert
    expect(result.shipsToLaunch).toStrictEqual(
      [1, 2].map((ordinal) => ({ id: "S-1-8-" + ordinal, ownerPlayerId: playerId, type: "SCOUT", planetId: planet.id })),
    )
    expect(result.creditChanges.get(playerId)).toBe("-30")
    expect(reversed).toStrictEqual(result)
    const lowerBalance = resolveTurn(
      { ...state, players: [{ id: playerId, balance: "29.999" }], orders: orders.toReversed() },
      createSeededRng(),
    )
    expect(lowerBalance.shipsToLaunch).toStrictEqual(result.shipsToLaunch.slice(0, 1))
    expect(lowerBalance.creditChanges.get(playerId)).toBe("-15")
  })
})
