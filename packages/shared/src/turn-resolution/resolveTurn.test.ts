import { Assert, Range } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { assert, integer, property, uuid } from "fast-check"
import { describe, expect, it } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/Building.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { SHIP_TEMPLATES, ShipIdSchema } from "#shared/domain/world/ships/Ship.ts"
import { quoteTravel, type TravelBody } from "#shared/domain/world/ships/travel.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "#shared/turn-resolution/resolveTurn.ts"
import type { TurnState } from "#shared/turn-resolution/TurnState.ts"

describe("resolveTurn", () => {
  it("TR-0009 When one or more valid claims remain for an unowned planet at resolution, choose one winning ship with a seeded fair draw independent of submission order. Consume only that ship and leave each unsuccessful ship stationed there.", () => {
    assert(
      property(integer(), integer({ min: 2, max: 16 }), (seed, count) => {
        // Arrange
        const players = Array.from({ length: count }, (_, i) => ({
          id: PlayerIdSchema.parse("00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0")),
        }))
        const first = createPlanetStub({ id: "A" }),
          solo = createPlanetStub({ id: "B" }),
          last = createPlanetStub({ id: "C" })
        const [leader] = players
        Assert.isDefined(leader)
        const rival = players.at(-1)
        Assert.isDefined(rival)
        const owned = createPlanetStub({ id: "D", ownerPlayerId: leader.id })
        const contenders = (planet: typeof first): TurnState["claims"] =>
          players.map(({ id: playerId }, i) => ({
            playerId,
            planetId: planet.id,
            shipId: ShipIdSchema.parse(planet.id + "-" + i),
            ship: { ownerPlayerId: playerId, type: "COLONY_SHIP", planetId: planet.id },
          }))
        const a = contenders(first),
          c = contenders(last)
        const [single] = contenders(solo)
        Assert.isDefined(single)
        const moving = { ...single, shipId: ShipIdSchema.parse("departing") }
        const invalid: TurnState["claims"] = [
          ...contenders(owned),
          moving,
          { ...single, shipId: ShipIdSchema.parse("wrong-type"), ship: { ...single.ship, type: "TRANSPORT" } },
          { ...single, shipId: ShipIdSchema.parse("wrong-owner"), ship: { ...single.ship, ownerPlayerId: rival.id } },
          { ...single, shipId: ShipIdSchema.parse("at-star"), ship: { ...single.ship, planetId: null } },
          { ...single, planetId: createPlanetStub({ id: "absent" }).id },
        ]
        const start: TravelBody = { kind: "planet", id: solo.id, name: "B", x: 0, y: 0, coordinates: "10:10:05" }
        const route = quoteTravel(start, { ...start, kind: "star", id: "far", x: 4 }, SHIP_TEMPLATES.COLONY_SHIP, [])
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          loadShips: [],
          loadItems: [],
          loadOrders: [],
          releaseOrders: [],
          releaseItems: [],
          mines: [],
          gameId: GameIdSchema.parse(1),
          turn: 4,
          players,
          planets: [last, owned, solo, first],
          claims: [...c, single, ...invalid, ...a],
          shipMoves: [{ cargoIds: [], shipId: moving.shipId, playerId: moving.playerId, route, completedTurns: 0 }],
          shipbuildOrders: [],
          constructionOrders: [],
          buildings: [],
        }
        const oracle = createSeededRng(seed),
          rng = createSeededRng(seed),
          replay = createSeededRng(seed)
        const expected = [
          a[oracle.int(Range.integer({ min: 0, max: count - 1 }))],
          single,
          c[oracle.int(Range.integer({ min: 0, max: count - 1 }))],
        ]
        // Act
        const resolved = resolveTurn(state, rng)
        const reversed = resolveTurn(
          { ...structuredClone(state), claims: state.claims.toReversed(), planets: state.planets.toReversed() },
          replay,
        )
        // Assert
        expect(resolved.claimedPlanets).toStrictEqual(
          expected.map((winner) => {
            Assert.isDefined(winner)
            return { planetId: winner.planetId, shipId: winner.shipId, playerId: winner.playerId }
          }),
        )
        expect(resolved.buildingsToPlace).toStrictEqual(
          [first, solo, last].map((p) => ({ planetId: p.id, type: "COMMAND_CENTER", site: 0 })),
        )
        expect(rng.getState()).toStrictEqual(oracle.getState())
        expect(replay.getState()).toStrictEqual(oracle.getState())
        expect(reversed).toStrictEqual(resolved)
      }),
    )
  })

  it("TR-0001 When a turn has no eligible automatic effects, trips in progress or submitted orders, resolving it preserves the supplied game state.", () => {
    assert(
      property(integer({ min: 1, max: 100 }), uuid({ version: 4 }), uuid({ version: 4 }), (turn, playerId, planetId) => {
        // Arrange
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          loadShips: [],
          loadItems: [],
          loadOrders: [],
          releaseOrders: [],
          releaseItems: [],
          mines: [],
          claims: [],
          gameId: typedParse(GameIdSchema, 1),
          turn,
          players: [{ id: typedParse(PlayerIdSchema, playerId) }],
          shipMoves: [],
          shipbuildOrders: [],
          constructionOrders: [],
          buildings: [],
          planets: [createPlanetStub({ id: planetId, ownerPlayerId: playerId })],
        }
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
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          loadShips: [],
          loadItems: [],
          loadOrders: [],
          releaseOrders: [],
          releaseItems: [],
          mines: [],
          claims: [],
          gameId: typedParse(GameIdSchema, 1),
          turn: 1,
          players: [],
          planets: [],
          shipMoves: [],
          shipbuildOrders: [],
          constructionOrders: [],
          buildings: [],
        }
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
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          loadShips: [],
          loadItems: [],
          loadOrders: [],
          releaseOrders: [],
          releaseItems: [],
          mines: [],
          claims: [],
          gameId: typedParse(GameIdSchema, 1),
          turn: 3,
          players: [{ id: first }, { id: second }],
          planets: [other, unowned, home, colony],
          shipMoves: [],
          shipbuildOrders: [],
          constructionOrders: [],
          buildings: [
            { type: BuildingType.TRADE_CENTER, planetId: home.id },
            { type: BuildingType.COMMAND_CENTER, planetId: home.id },
            { type: BuildingType.TRADE_CENTER, planetId: unowned.id },
            ...Array.from({ length: extraCenters }, () => ({ type: BuildingType.TRADE_CENTER, planetId: colony.id })),
            ...Array.from({ length: otherCenters }, () => ({ type: BuildingType.TRADE_CENTER, planetId: other.id })),
          ],
        }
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
      property(
        integer({ min: 1, max: 200 }),
        integer({ min: 2, max: 9 }),
        integer(),
        uuid({ version: 4 }),
        uuid({ version: 4 }),
        (quote, site, seed, firstId, secondId) => {
          // Arrange
          const first = typedParse(PlayerIdSchema, firstId)
          const second = typedParse(PlayerIdSchema, secondId)
          const home = createPlanetStub({ id: "home", ownerPlayerId: first, area: site + 1 })
          const colony = createPlanetStub({ id: "colony", ownerPlayerId: second, area: site + 2 })
          const orders = [
            { playerId: first, planetId: home.id, site, type: BuildingType.TRADE_CENTER, cost: quote },
            { playerId: second, planetId: colony.id, site: site + 1, type: BuildingType.TRADE_CENTER, cost: quote + 1 },
          ]
          const state: TurnState = {
            refining: [],
            unloadOrders: [],
            unloadShips: [],
            loadShips: [],
            loadItems: [],
            loadOrders: [],
            releaseOrders: [],
            releaseItems: [],
            mines: [],
            claims: [],
            gameId: typedParse(GameIdSchema, 1),
            turn: 3,
            players: [{ id: first }, { id: second }],
            planets: [home, colony],
            buildings: [
              { type: BuildingType.COMMAND_CENTER, planetId: home.id },
              { type: BuildingType.TRADE_CENTER, planetId: home.id },
              { type: BuildingType.COMMAND_CENTER, planetId: colony.id },
            ],
            shipMoves: [],
            shipbuildOrders: [],
            constructionOrders: orders,
          }
          const before = structuredClone(state)
          // Act
          const resolved = resolveTurn(state, createSeededRng(seed))
          const replay = resolveTurn(before, createSeededRng(seed))
          const next = resolveTurn(
            {
              ...state,
              turn: 4,
              shipMoves: [],
              shipbuildOrders: [],
              constructionOrders: [],
              buildings: [...state.buildings, ...resolved.buildingsToPlace],
            },
            createSeededRng(seed),
          )
          // Assert
          expect(resolved.buildingsToPlace).toStrictEqual([
            { planetId: home.id, site, type: "TRADE_CENTER" },
            { planetId: colony.id, site: site + 1, type: "TRADE_CENTER" },
          ])
          expect(resolved.creditChanges).toStrictEqual(
            new Map([
              [first, String(10 - quote)],
              [second, String(-(quote + 1))],
            ]),
          )
          expect(next.creditChanges).toStrictEqual(
            new Map([
              [first, "20"],
              [second, "10"],
            ]),
          )
          expect(next.buildingsToPlace).toStrictEqual([])
          expect(replay).toStrictEqual(resolved)
          expect(state).toStrictEqual(before)
        },
      ),
    )
  })

  it("TR-0006 When a turn resolves a submitted move, charge the full price once and travel the first segment during that turn. Each subsequent turn travels up to the departure speed on the same direct route and stops at the destination on the final segment.", () => {
    assert(
      property(integer({ min: 1, max: 60 }), integer({ min: 1, max: 12 }), integer(), (tenths, thrust, seed) => {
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
        const route = quoteTravel(origin, destination, { thrust, emptyMass: 4, cargoSize: 4 }, [])
        const enRoute = Array.from({ length: route.turns - 1 }, (_, step) => ({
          shipId,
          station: null,
          trip: { route, completedTurns: step + 1 },
        }))
        const expectedUpdates = [...enRoute, { shipId, station: { kind: "star", id: "sun" }, trip: null }]
        const charges = [new Map([[playerId, String(-route.cost)]]), ...enRoute.map(() => new Map())]
        let traveled = 0
        for (let step = 0; step < route.turns; step++) {
          const state: TurnState = {
            refining: [],
            unloadOrders: [],
            unloadShips: [],
            loadShips: [],
            loadItems: [],
            loadOrders: [],
            releaseOrders: [],
            releaseItems: [],
            mines: [],
            claims: [],
            gameId: typedParse(GameIdSchema, 1),
            turn: step + 1,
            players: [{ id: playerId }],
            planets: [],
            buildings: [],
            shipbuildOrders: [],
            constructionOrders: [],
            shipMoves: [{ cargoIds: [], playerId, shipId, route, completedTurns: step }],
          }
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
      property(integer({ min: 1, max: 100 }), integer({ min: 1, max: 75 }), integer(), (turn, cost, seed) => {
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
        const shipbuildOrders = yards.map(({ yard, playerId, type }, i) => ({
          yardId: yard.id,
          playerId,
          planetId: yard.planetId,
          type,
          cost: cost + i,
        }))
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          loadShips: [],
          loadItems: [],
          loadOrders: [],
          releaseOrders: [],
          releaseItems: [],
          mines: [],
          claims: [],
          gameId: typedParse(GameIdSchema, 1),
          turn,
          players: [{ id: bob }, { id: alice }],
          shipbuildOrders,
          planets: [home, colony, rival],
          buildings: yards.map(({ yard }) => yard),
          shipMoves: [],
          constructionOrders: [],
        }
        // Act
        const result = resolveTurn(state, createSeededRng(seed))
        const own = resolveTurn(
          { ...state, shipbuildOrders: shipbuildOrders.filter((o) => o.playerId === alice).toReversed() },
          createSeededRng(seed),
        )
        // Assert
        expect(result.creditChanges).toStrictEqual(
          new Map([
            [alice, String(-2 * cost - 3)],
            [bob, String(-cost)],
          ]),
        )
        expect(result.shipsToLaunch).toStrictEqual([
          { id: `S-1-${turn}-1`, ownerPlayerId: alice, type: "SCOUT", planetId: home.id },
          { id: `T-1-${turn}-2`, ownerPlayerId: alice, type: "TRANSPORT", planetId: colony.id },
          { id: `C-2-${turn}-1`, ownerPlayerId: bob, type: "COLONY_SHIP", planetId: rival.id },
        ])
        expect(own.shipsToLaunch).toStrictEqual(result.shipsToLaunch.slice(0, 2))
        expect(
          resolveTurn(
            { ...state, players: state.players.toReversed(), shipbuildOrders: shipbuildOrders.toReversed() },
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
        const loaded = quoteTravel(origin, destination, SHIP_TEMPLATES.SCOUT, [0.75])
        const mid = createPlanetStub({ id: "mid", x: x + 6, y: y + 1.5 })
        const overlap = createPlanetStub({ id: "overlap", x: x + 8, y: y + 1.5 })
        const pointEdge = createPlanetStub({ id: "point-edge", x: x - 1.5, y })
        const far = createPlanetStub({ id: "far", x: x + 11.5, y })
        const past = createPlanetStub({ id: "past", x: x + 11.50001, y })
        const early = createPlanetStub({ id: "early", x: x + 2, y: y + 1.5 })
        const other = createPlanetStub({ id: "other", x: x + 40, y: y + 20 })
        const routeB = quoteTravel(
          { ...origin, x: x + 40, y: y + 20 },
          { ...destination, x: x + 42, y: y + 20 },
          SHIP_TEMPLATES.COLONY_SHIP,
          [],
        )
        const shipId = ShipIdSchema.parse("S-01"),
          second = ShipIdSchema.parse("C-02"),
          third = ShipIdSchema.parse("S-03")
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          loadShips: [],
          loadItems: [],
          loadOrders: [],
          releaseOrders: [],
          releaseItems: [],
          mines: [],
          claims: [],
          gameId: typedParse(GameIdSchema, 1),
          turn: 2,
          players: [{ id: alice }, { id: bob }],
          buildings: [],
          shipbuildOrders: [],
          constructionOrders: [],
          planets: [early, mid, overlap, far, past, other],
          shipMoves: [
            { cargoIds: [], playerId: alice, shipId, route: light, completedTurns: 0 },
            { cargoIds: [], playerId: bob, shipId: second, route: routeB, completedTurns: 0 },
            { cargoIds: [], playerId: alice, shipId: third, route: light, completedTurns: 1 },
          ],
        }
        // Act
        const result = resolveTurn(state, createSeededRng(seed))
        const slow = resolveTurn(
          { ...state, shipMoves: [{ cargoIds: [], shipId, playerId: alice, route: loaded, completedTurns: 0 }] },
          createSeededRng(seed),
        )
        const arrival = resolveTurn(
          { ...state, shipMoves: [{ cargoIds: [], playerId: alice, shipId, route: light, completedTurns: 1 }] },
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
            shipMoves: [{ cargoIds: [], playerId: alice, shipId, route: colocated, completedTurns: 0 }],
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
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          loadShips: [],
          loadItems: [],
          loadOrders: [],
          releaseOrders: [],
          releaseItems: [],
          mines: [],
          claims: [],
          gameId: typedParse(GameIdSchema, 1),
          turn: 1,
          players: [{ id: player }],
          planets: [home],
          shipMoves: [],
          shipbuildOrders: [],
          constructionOrders: [],
          buildings: [{ type: BuildingType.TRADE_CENTER, planetId: home.id }],
        }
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
})
