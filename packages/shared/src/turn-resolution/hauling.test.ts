import { assert, integer, property } from "fast-check"
import { describe, it, expect } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { ItemIdSchema } from "#shared/domain/world/Item.ts"
import { SHIP_TEMPLATES, ShipIdSchema } from "#shared/domain/world/ships/Ship.ts"
import { quoteTravel, type TravelBody } from "#shared/domain/world/ships/travel.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "./resolveTurn.ts"
import type { TurnState } from "./TurnState.ts"

const alice = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001"),
  bob = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000002")
const shipId = ShipIdSchema.parse("T-01")
const state: TurnState = {
  gameId: GameIdSchema.parse(1),
  turn: 1,
  players: [{ id: alice }, { id: bob }],
  planets: [],
  buildings: [],
  mines: [],
  shipMoves: [],
  claims: [],
  shipbuildOrders: [],
  constructionOrders: [],
  releaseOrders: [],
  releaseItems: [],
  loadOrders: [],
  loadItems: [],
  loadShips: [],
  refining: [],
  unloadOrders: [],
  unloadShips: [],
}
const home: TravelBody = { kind: "planet", id: "home", name: "Home", coordinates: "01:01:01", x: 48, y: 62 },
  away: TravelBody = { kind: "star", id: "away", name: "Away", coordinates: "02:02", x: 52, y: 75 }
const cargoIds = ["a", "b", "c", "d"].map((id) => ItemIdSchema.parse(id))
describe("hauling", () => {
  it("should meet TR-0018 When a ship travels a resolved segment of X LY, append that actual distance for the ship’s owner to the history of each individual item that was aboard during that travel. Detours, repeated legs and the clamped last segment all count.", () => {
    assert(
      property(integer(), integer({ min: 1, max: 8 }), integer({ min: 1, max: 9 }), (seed, dx, dy) => {
        // Arrange
        const destination = { ...away, x: home.x + dx / 3, y: home.y + dy },
          route = quoteTravel(home, destination, SHIP_TEMPLATES.TRANSPORT, [1, 1]),
          reverse = quoteTravel(destination, home, SHIP_TEMPLATES.TRANSPORT, [1, 1])
        let turn = 1
        for (const leg of [route, reverse, route]) {
          let prior = leg.origin
          const intermediate = Array.from({ length: leg.turns - 1 }, (_, i) => {
            const fraction = ((i + 1) * leg.speed) / leg.distance
            return {
              ...leg.origin,
              x: leg.origin.x + (leg.destination.x - leg.origin.x) * fraction,
              y: leg.origin.y + (leg.destination.y - leg.origin.y) * fraction,
            }
          })
          for (const [completedTurns, end] of [...intermediate, leg.destination].entries()) {
            const input = {
              ...state,
              turn,
              shipMoves: [{ shipId, playerId: bob, route: leg, completedTurns, cargoIds: cargoIds.slice(0, 2) }],
            }
            const rng = createSeededRng(seed),
              initialRng = rng.getState()
            // Act
            const resolved = resolveTurn(input, rng)
            // Assert
            const expected = Math.hypot(end.x - prior.x, end.y - prior.y)
            expect(resolved.haulLegs).toStrictEqual(cargoIds.slice(0, 2).map((itemId) => ({ itemId, playerId: bob, distance: expected })))
            expect(rng.getState()).toStrictEqual(initialRng)
            expect(resolveTurn(structuredClone(input), createSeededRng(seed))).toStrictEqual(resolved)
            prior = end
            turn++
          }
        }
        const colocated = quoteTravel(home, { ...destination, x: home.x, y: home.y }, SHIP_TEMPLATES.TRANSPORT, [1])
        expect(
          resolveTurn(
            { ...state, shipMoves: [{ shipId, playerId: alice, route: colocated, completedTurns: 0, cargoIds }] },
            createSeededRng(seed),
          ).haulLegs,
        ).toStrictEqual([])
        expect(resolveTurn(state, createSeededRng(seed)).haulLegs).toStrictEqual([])
      }),
    )
  })

  it("should meet TR-0019 When several items share a trip, each records its own actual LY independently of shipment size, other cargo or previous history. At refinement an alloy begins its own history and its source histories are retained as they were.", () => {
    assert(
      property(integer(), integer({ min: 1, max: 4 }), integer({ min: 1, max: 99 }), (seed, count, millionths) => {
        // Arrange
        const destination = { ...away, x: home.x + millionths / 1000000, y: home.y + millionths / 2000000 },
          aboard = cargoIds.slice(0, count)
        const route = quoteTravel(
          home,
          destination,
          SHIP_TEMPLATES.TRANSPORT,
          aboard.map(() => 1),
        )
        const move = { shipId, playerId: alice, route, completedTurns: 0, cargoIds: aboard }
        const other = { ...move, shipId: ShipIdSchema.parse("T-02"), playerId: bob, cargoIds: [ItemIdSchema.parse("other")] }
        // Act
        const together = resolveTurn({ ...state, shipMoves: [other, move] }, createSeededRng(seed)).haulLegs
        const replay = resolveTurn(
          { ...state, shipMoves: [{ ...move, cargoIds: aboard.toReversed() }, other] },
          createSeededRng(seed),
        ).haulLegs
        // Assert
        const distance = Math.hypot(destination.x - home.x, destination.y - home.y)
        const foreign = [{ itemId: ItemIdSchema.parse("other"), playerId: bob, distance }]
        expect(together.filter((h) => h.playerId === bob)).toStrictEqual(foreign)
        expect(replay.filter((h) => h.playerId === bob)).toStrictEqual(foreign)
        expect(together).toHaveLength(count + 1)
        for (const itemId of aboard) {
          const individual = resolveTurn(
            {
              ...state,
              shipMoves: [{ ...move, route: quoteTravel(home, destination, SHIP_TEMPLATES.TRANSPORT, [1]), cargoIds: [itemId] }],
            },
            createSeededRng(seed),
          )
          const expected = [{ itemId, playerId: alice, distance }]
          expect(individual.haulLegs).toStrictEqual(expected)
          expect(together.filter((h) => h.itemId === itemId)).toStrictEqual(expected)
          expect(replay.filter((h) => h.itemId === itemId)).toStrictEqual(expected)
        }
      }),
    )
  })
})
