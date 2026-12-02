import { Assert } from "@guillaume-docquier/tools-ts"
import { assert, integer, property } from "fast-check"
import { describe, it, expect } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { canRefine, type RefiningItem } from "#shared/domain/world/buildings/RefineOrder.ts"
import { ItemIdSchema, type ItemId } from "#shared/domain/world/Item.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/Ship.ts"
import { quoteTravel } from "#shared/domain/world/ships/travel.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "./resolveTurn.ts"
import type { TurnState } from "./TurnState.ts"
const alice = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001"),
  bob = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000002")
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

const planet = createPlanetStub({ id: "foundry", ownerPlayerId: alice })
function fixture(
  turn: number,
  site: number,
  distance: number,
): Omit<TurnState["refining"][number], "refinery"> & { refinery: ReturnType<typeof createBuildingStub> } {
  const refinery = createBuildingStub({
    type: "REFINERY",
    site,
    planetId: planet.id,
    id: "00000000-0000-4000-8000-" + String(site).padStart(12, "0"),
  })
  const inputs = Array.from({ length: 4 }, (_, i) => ({
    id: ItemIdSchema.parse("M-" + site + "-" + i),
    type: "METAL" as const,
    mass: 1 as const,
    producerPlayerId: [alice, bob, alice, bob][i] ?? alice,
    originSite: i,
    originPlanetId: planet.id,
    producedTurn: 1,
    haulHistory: [{ turn: turn - 1, playerId: bob, distance: distance + i }],
    planetId: planet.id,
    pile: "DROP_OFF" as const,
  }))
  return {
    refinery,
    inputs,
    order: { refineryId: refinery.id, planetId: planet.id, playerId: alice, itemIds: inputs.map((i) => i.id), pile: "PICKUP" as const },
  }
}
describe("refinery settlement", () => {
  it("should meet TR-0020 When a valid refinement resolves, consume only its four selected metals and create one separately identifiable alloy in its chosen output pile. Inputs delivered or mined during N and alloy produced during N first become eligible for another action on N+1.", () => {
    assert(
      property(integer(), integer({ min: 3, max: 70 }), integer({ min: 1, max: 80 }), (seed, turn, site) => {
        // Arrange
        const first = fixture(turn, site, 2),
          second = fixture(turn, site + 1, 4),
          run = (refining: TurnState["refining"]): ReturnType<typeof resolveTurn> =>
            resolveTurn({ ...state, turn, planets: [planet], refining }, createSeededRng(seed))
        const original = structuredClone(first)
        const sameFactory = { ...second, refinery: first.refinery, order: { ...second.order, refineryId: first.refinery.id } }
        expect(run([first, sameFactory]).alloys).toStrictEqual(run([first]).alloys)
        expect(run([{ ...first, inputs: [...first.inputs, ...second.inputs] }]).alloys).toStrictEqual(run([first]).alloys)
        // Act
        const pair = run([first, second]),
          [alloy] = pair.alloys
        Assert.isDefined(alloy)
        // Assert
        expect(pair.alloys).toHaveLength(2)
        expect(alloy).toStrictEqual({
          id: "A-foundry-" + (site + 1) + "-" + turn,
          site,
          planetId: planet.id,
          refinerPlayerId: alice,
          pile: "PICKUP",
          components: first.inputs.map(({ planetId: _p, pile: _s, ...metal }) => metal),
        })
        expect(run([first]).alloys).toStrictEqual([alloy])
        expect(
          run([{ ...first, inputs: first.inputs.toReversed(), order: { ...first.order, itemIds: first.order.itemIds.toReversed() } }])
            .alloys,
        ).toStrictEqual([alloy])
        expect(run([second, first]).alloys.toReversed()).toStrictEqual(pair.alloys)
        expect(run([first, first]).alloys).toStrictEqual([alloy])
        const repeated = { ...second, inputs: first.inputs, order: { ...second.order, itemIds: first.order.itemIds } }
        expect(run([first, repeated]).alloys).toStrictEqual([alloy])
        const [one, ...rest] = first.inputs
        Assert.isDefined(one)
        for (const inputs of [rest, [{ ...one, producedTurn: turn }, ...rest], [{ ...one, pile: "PICKUP" as const }, ...rest]]) {
          expect(run([{ ...first, inputs }]).alloys).toStrictEqual([])
        }
        for (const order of [
          { ...first.order, playerId: bob },
          { ...first.order, refineryId: second.refinery.id },
          { ...first.order, itemIds: first.order.itemIds.slice(0, 3) },
          { ...first.order, itemIds: [one.id, one.id, one.id, one.id] },
        ]) {
          expect(run([{ ...first, order }]).alloys).toStrictEqual([])
        }
        expect(run([{ ...first, refinery: undefined }]).alloys).toStrictEqual([])
        expect(run([{ ...first, refinery: { ...first.refinery, type: "MINE" } }]).alloys).toStrictEqual([])
        expect(
          run([{ ...first, refinery: { ...first.refinery, planetId: createPlanetStub({ id: "elsewhere" }).id } }]).alloys,
        ).toStrictEqual([])
        const items = new Map(first.inputs.map((i) => [i.id, i]))
        expect(
          canRefine(first.order, first.refinery, {
            owner: alice,
            turn,
            items: new Map<ItemId, RefiningItem>([...items, [one.id, { ...one, type: "ALLOY" as const }]]),
            committed: new Set(),
          }),
        ).toBe(false)
        expect(canRefine(first.order, first.refinery, { owner: alice, turn, items, committed: new Set([one.id]) })).toBe(false)
        expect(canRefine(first.order, undefined, { owner: alice, turn, items, committed: new Set() })).toBe(false)
        const conflict = { ...state, turn, planets: [planet], refining: [first], releaseOrders: [first.order] }
        expect(resolveTurn(conflict, createSeededRng(seed)).alloys).toStrictEqual([])
        const load = {
          id: "test",
          playerId: alice,
          shipId: ShipIdSchema.parse("T-01"),
          planetId: planet.id,
          items: [{ id: one.id, pile: "DROP_OFF" as const }],
        }
        expect(resolveTurn({ ...conflict, releaseOrders: [], loadOrders: [load] }, createSeededRng(seed)).alloys).toStrictEqual([])
        expect(first).toStrictEqual(original)
      }),
    )
  })

  it("should meet TR-0021 When a ship carries an alloy after refinement, append its actual LY only to that alloy’s own history. The four component histories remain unchanged.", () => {
    assert(
      property(integer(), integer({ min: 1, max: 120 }), (seed, tenths) => {
        // Arrange
        const first = fixture(4, 3, tenths / 7),
          before = structuredClone(first)
        const [alloy] = resolveTurn({ ...state, turn: 4, planets: [planet], refining: [first] }, createSeededRng(seed)).alloys
        Assert.isDefined(alloy)
        const origin = { kind: "planet" as const, id: planet.id, name: "Foundry", coordinates: "21:21:10", x: 0, y: 0 },
          route = quoteTravel(
            origin,
            { ...origin, kind: "star", id: "sun", x: tenths / 10 },
            { thrust: 64, emptyMass: 4, cargoSize: 4 },
            [1],
          )
        // Act
        const result = resolveTurn(
          {
            ...state,
            turn: 5,
            shipMoves: [{ shipId: ShipIdSchema.parse("T-01"), playerId: bob, route, completedTurns: 0, cargoIds: [alloy.id] }],
          },
          createSeededRng(seed),
        )
        // Assert
        expect(result.haulLegs).toHaveLength(1)
        expect(result.haulLegs[0]).toMatchObject({ itemId: alloy.id, playerId: bob })
        expect(result.haulLegs[0]?.distance).toBeCloseTo(Math.min(route.speed, route.distance), 12)
        expect(alloy.components.map((m) => m.haulHistory)).toStrictEqual(before.inputs.map((m) => m.haulHistory))
      }),
    )
  })
})
