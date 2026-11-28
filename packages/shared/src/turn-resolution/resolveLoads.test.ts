import { Assert, Range } from "@guillaume-docquier/tools-ts"
import { assert, integer, property } from "fast-check"
import { describe, it, expect } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { ItemIdSchema, Pile } from "#shared/domain/world/Item.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { ReleaseItem } from "#shared/domain/world/ReleaseOrder.ts"
import { canLoadAt, loadSelection } from "#shared/domain/world/ships/LoadOrder.ts"
import { inspectShip, ShipIdSchema, SHIP_TEMPLATES } from "#shared/domain/world/ships/Ship.ts"
import { quoteTravel } from "#shared/domain/world/ships/travel.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "./resolveTurn.ts"
import type { TurnState } from "./TurnState.ts"
describe("per-item load resolution", () => {
  it("should meet TR-0015 When different players request the same pickup item, choose one eligible requesting ship at random for that item independently of submission time. Load uncontested items that still fit even if another selected item was lost.", () => {
    assert(
      property(integer(), integer({ min: 2, max: 50 }), (seed, turn) => {
        // Arrange
        const alice = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001"),
          bob = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000002")
        const source = createPlanetStub({ id: "colony", ownerPlayerId: alice }),
          other = createPlanetStub({ id: "other", ownerPlayerId: bob })
        const a = { id: ShipIdSchema.parse("A"), planetId: source.id, ownerPlayerId: alice, type: "TRANSPORT" as const, freeSlots: 4 },
          b = { ...a, id: ShipIdSchema.parse("B"), ownerPlayerId: bob }
        const items = ["a", "b", "c", "d", "e", "f"].map((id) => ({
          id: ItemIdSchema.parse(id),
          planetId: source.id,
          producedTurn: turn - 1,
          pile: Pile.PICKUP,
        }))
        const [x, y, z, w] = items
        Assert.isDefined(x)
        Assert.isDefined(y)
        Assert.isDefined(z)
        Assert.isDefined(w)
        const common = { id: "00000000-0000-4000-8000-000000000001", planetId: source.id }
        const orders = [
          { ...common, shipId: b.id, playerId: bob, items: [w, y, x] },
          { ...common, id: "00000000-0000-4000-8000-000000000002", shipId: a.id, playerId: alice, items: [z, y, x] },
        ]
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          gameId: GameIdSchema.parse(1),
          turn,
          players: [{ id: alice }, { id: bob }],
          planets: [source, other],
          buildings: [],
          constructionOrders: [],
          shipbuildOrders: [],
          claims: [],
          shipMoves: [],
          mines: [],
          releaseOrders: [],
          releaseItems: [],
          loadOrders: orders,
          loadShips: [b, a],
          loadItems: items,
        }
        const rng = createSeededRng(seed),
          oracle = createSeededRng(seed),
          before = structuredClone(state)
        const roll = (): typeof a.id => {
          const winner = [a.id, b.id][oracle.int(Range.integer({ min: 0, max: 1 }))]
          Assert.isDefined(winner)
          return winner
        }
        const expected = [
          { itemId: x.id, shipId: roll() },
          { itemId: y.id, shipId: roll() },
          { itemId: z.id, shipId: a.id },
          { itemId: w.id, shipId: b.id },
        ]
        // Act
        const result = resolveTurn(state, rng)
        const reverse = {
          ...state,
          loadOrders: orders.toReversed().map((o) => ({ ...o, items: o.items.toReversed() })),
          loadItems: items.toReversed(),
          loadShips: [a, b],
        }
        // Assert
        expect(result.loadedItems).toStrictEqual(expected)
        expect(result).toStrictEqual(resolveTurn(reverse, createSeededRng(seed)))
        expect(rng.getState()).toStrictEqual(oracle.getState())
        expect(state).toStrictEqual(before)
        const [guest, one] = orders
        Assert.isDefined(guest)
        Assert.isDefined(one)
        const privateUnit = { ...x, pile: Pile.DROP_OFF }
        const local = { ...one, items: [{ id: x.id, pile: Pile.DROP_OFF }] }
        const rival = { ...guest, items: [{ id: x.id, pile: Pile.DROP_OFF }] }
        expect(resolveTurn({ ...state, loadItems: [privateUnit], loadOrders: [rival] }, createSeededRng(seed)).loadedItems).toStrictEqual(
          [],
        )
        expect(resolveTurn({ ...state, loadItems: [privateUnit], loadOrders: [local] }, createSeededRng(seed)).loadedItems).toStrictEqual([
          { itemId: x.id, shipId: a.id },
        ])
        expect(resolveTurn({ ...state, loadItems: [x], loadOrders: [local] }, createSeededRng(seed)).loadedItems).toStrictEqual([])
        const tiny = { ...state, loadShips: [{ ...a, freeSlots: 1 }], loadOrders: [one] }
        expect(resolveTurn(tiny, createSeededRng(seed)).loadedItems).toStrictEqual([{ itemId: x.id, shipId: a.id }])
        for (const invalid of [
          { ...x, planetId: other.id },
          { ...x, producedTurn: turn },
          { ...x, pile: Pile.DROP_OFF },
        ] satisfies ReleaseItem[]) {
          const changed = resolveTurn({ ...state, loadOrders: [guest], loadItems: [invalid, w] }, createSeededRng(seed))
          expect(changed.loadedItems).toStrictEqual([{ itemId: w.id, shipId: b.id }])
        }
        const trip = {
          cargoIds: [],
          shipId: a.id,
          playerId: alice,
          completedTurns: 0,
          route: {
            origin: { kind: "planet" as const, id: source.id, name: "Colony", coordinates: "40:40:10", x: 0, y: 0 },
            destination: { kind: "planet" as const, id: other.id, name: "Other", coordinates: "40:41:10", x: 2, y: 0 },
            speed: 4,
            turns: 1,
            distance: 2,
            cost: 2,
          },
        }
        expect(resolveTurn({ ...state, loadOrders: [one], shipMoves: [trip] }, createSeededRng(seed)).loadedItems).toStrictEqual([])
        const byId = new Map(items.map((item) => [item.id, item]))
        expect(loadSelection([z.id, x.id], source.id, false, turn, byId, new Set(), 2)).toStrictEqual([
          { id: x.id, pile: Pile.PICKUP },
          { id: z.id, pile: Pile.PICKUP },
        ])
        for (const wrong of [[], [x.id, x.id], [x.id, y.id, z.id], [x.id, ItemIdSchema.parse("missing")]]) {
          expect(loadSelection(wrong, source.id, true, turn, byId, new Set(), 2)).toBeUndefined()
        }
        expect(loadSelection([x.id, w.id], source.id, true, turn, byId, new Set([w.id]), 2)).toBeUndefined()
        expect(loadSelection([x.id], source.id, true, turn, new Map([[x.id, { ...x, producedTurn: turn }]]), new Set(), 1)).toBeUndefined()
        expect(
          loadSelection([x.id], source.id, false, turn, new Map([[x.id, { ...x, pile: Pile.DROP_OFF }]]), new Set(), 1),
        ).toBeUndefined()
        expect(loadSelection([x.id], source.id, true, turn, new Map([[x.id, { ...x, pile: Pile.DROP_OFF }]]), new Set(), 1)).toStrictEqual([
          { id: x.id, pile: Pile.DROP_OFF },
        ])
        expect(loadSelection([x.id], source.id, true, turn, new Map([[x.id, { ...x, planetId: other.id }]]), new Set(), 1)).toBeUndefined()
        expect(loadSelection([x.id], source.id, true, turn, new Map([[x.id, { ...x, pile: null }]]), new Set(), 1)).toBeUndefined()
        expect(canLoadAt(a, alice, source.id, bob)).toBe(true)
        for (const bad of [undefined, { ...a, ownerPlayerId: bob }, { ...a, planetId: other.id }, { ...a, freeSlots: 0 }]) {
          expect(canLoadAt(bad, alice, source.id, bob)).toBe(false)
        }
        expect(canLoadAt(a, alice, source.id, null)).toBe(false)
        expect(canLoadAt(a, alice, source.id, undefined)).toBe(false)
      }),
    )
  })

  it("should meet TR-0016 When a load resolves, move only the awarded items from their source piles to the ship, preserving identity and history. Increase departure mass only by those items’ mass, so the next trip uses the new speed.", () => {
    assert(
      property(integer(), integer({ min: 2, max: 70 }), (seed, turn) => {
        // Arrange
        const player = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
        const colony = createPlanetStub({ id: "source", ownerPlayerId: player })
        const item = {
          id: ItemIdSchema.parse("M-source-2-1-1"),
          type: "METAL" as const,
          mass: 1 as const,
          producedTurn: 1,
          producerPlayerId: player,
          originPlanetId: colony.id,
          originSite: 1,
          haulHistory: [],
          planetId: colony.id,
          pile: Pile.PICKUP,
        }
        const origin = { kind: "planet" as const, id: colony.id, name: "Source", coordinates: "40:40:10", x: 0, y: 0 }
        const destination = { ...origin, id: "target", x: 8 }
        // Act & Assert
        const ratios: number[] = []
        for (const type of ["SCOUT", "TRANSPORT"] as const) {
          const ship = {
            id: ShipIdSchema.parse(type + "-1"),
            type,
            planetId: colony.id,
            ownerPlayerId: player,
            freeSlots: SHIP_TEMPLATES[type].cargoSize,
          }
          const state: TurnState = {
            refining: [],
            unloadOrders: [],
            unloadShips: [],
            gameId: GameIdSchema.parse(1),
            turn,
            players: [{ id: player }],
            planets: [colony],
            buildings: [],
            constructionOrders: [],
            shipbuildOrders: [],
            claims: [],
            shipMoves: [],
            mines: [],
            releaseItems: [],
            releaseOrders: [],
            loadItems: [item],
            loadShips: [ship],
            loadOrders: [
              {
                id: "00000000-0000-4000-8000-000000000001",
                shipId: ship.id,
                playerId: player,
                planetId: colony.id,
                items: [{ id: item.id, pile: item.pile }],
              },
            ],
          }
          const before = structuredClone(state),
            awards = resolveTurn(state, createSeededRng(seed)).loadedItems
          expect(awards).toStrictEqual([{ itemId: item.id, shipId: ship.id }])
          expect(state).toStrictEqual(before)
          const masses = awards.map((award) => {
            expect(award.shipId).toBe(ship.id)
            expect(award.itemId).toBe(item.id)
            return item.mass
          })
          const profile = inspectShip(type, masses),
            route = quoteTravel(origin, destination, profile, masses)
          expect(profile.occupiedSlots).toBe(1)
          expect(profile.currentSpeed).toBe(Math.sqrt(profile.thrust / (profile.emptyMass + item.mass)))
          expect(route.speed).toBe(profile.currentSpeed)
          ratios.push(route.speed / inspectShip(type, []).currentSpeed)
          expect(resolveTurn({ ...state, loadOrders: [] }, createSeededRng(seed)).loadedItems).toStrictEqual([])
        }
        const [scout, transport] = ratios
        Assert.isDefined(scout)
        Assert.isDefined(transport)
        expect(scout).toBeLessThan(transport)
      }),
    )
  })
})
