import { Assert } from "@guillaume-docquier/tools-ts"
import { assert, integer, property } from "fast-check"
import { it, describe, expect } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { ItemIdSchema, Pile } from "#shared/domain/world/Item.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ShipIdSchema, inspectShip } from "#shared/domain/world/ships/Ship.ts"
import { canUnload, unloadPiles } from "#shared/domain/world/ships/UnloadOrder.ts"
import { SUN_ID } from "#shared/domain/world/Sol.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "./resolveTurn.ts"
import type { TurnState } from "./TurnState.ts"
describe("unload settlement", () => {
  it("should meet TR-0017 When an unload resolves, move only its selected items with identities and contributor history intact. Remove their mass from the ship and use the resulting mass for its next move. Incoming items at a colony can first be targeted on the following turn.", () => {
    assert(
      property(integer(), integer({ min: 2, max: 4 }), integer({ min: 1, max: 20 }), (seed, count, turn) => {
        // Arrange
        const alice = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001"),
          bob = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000002")
        const planet = createPlanetStub({ id: "source", ownerPlayerId: alice }),
          away = createPlanetStub({ id: "away", ownerPlayerId: bob })
        const ids = Array.from({ length: count }, (_, i) => ItemIdSchema.parse("M-source-3-1-" + (i + 1))),
          [first, second] = ids
        Assert.isDefined(first)
        Assert.isDefined(second)
        const ship = { id: ShipIdSchema.parse("T-01"), ownerPlayerId: alice, planetId: planet.id, starId: null, itemIds: ids }
        const station = { kind: "planet" as const, id: planet.id },
          sun = { kind: "star" as const, id: SUN_ID }
        const order = {
          id: "00000000-0000-4000-8000-000000000001",
          shipId: ship.id,
          destination: station,
          pile: Pile.PICKUP,
          itemIds: [second],
          playerId: alice,
        }
        const state: TurnState = {
          gameId: GameIdSchema.parse(1),
          turn,
          players: [{ id: alice }, { id: bob }],
          planets: [planet, away],
          buildings: [],
          constructionOrders: [],
          shipbuildOrders: [],
          shipMoves: [],
          claims: [],
          mines: [],
          releaseOrders: [],
          releaseItems: [],
          loadOrders: [],
          loadShips: [],
          loadItems: [],
          refining: [],
          unloadOrders: [order],
          unloadShips: [ship],
        }
        const before = structuredClone(state),
          rng = createSeededRng(seed),
          initial = rng.getState()
        // Act
        const result = resolveTurn(state, rng),
          [transfer] = result.unloads
        Assert.isDefined(transfer)
        // Assert
        expect(result.unloads).toStrictEqual([order])
        expect(result.loadedItems).toStrictEqual([])
        expect(result).toStrictEqual(
          resolveTurn({ ...state, unloadShips: [{ ...ship, itemIds: ids.toReversed() }] }, createSeededRng(seed)),
        )
        expect(state).toStrictEqual(before)
        expect(rng.getState()).toStrictEqual(initial)
        const retained = ids.filter((id) => !transfer.itemIds.includes(id))
        expect(retained).toHaveLength(count - 1)
        expect(
          inspectShip(
            "TRANSPORT",
            retained.map(() => 1),
          ).currentSpeed,
        ).toBe(Math.sqrt(64 / (4 + count - 1)))
        const full = resolveTurn({ ...state, unloadOrders: [{ ...order, itemIds: ids }] }, createSeededRng(seed))
        expect(full.unloads.flatMap((o) => o.itemIds)).toStrictEqual(ids)
        expect(resolveTurn({ ...state, unloadOrders: [] }, createSeededRng(seed)).unloads).toStrictEqual([])
        const sunShip = { ...ship, planetId: null, starId: SUN_ID },
          delivery = { ...order, destination: sun, pile: Pile.DROP_OFF }
        expect(resolveTurn({ ...state, unloadShips: [sunShip], unloadOrders: [delivery] }, createSeededRng(seed)).unloads).toStrictEqual([
          delivery,
        ])
        const invalid = [
          { ...order, itemIds: [] },
          { ...order, itemIds: [first, first] },
          { ...order, itemIds: [first, ItemIdSchema.parse("elsewhere")] },
          { ...order, destination: sun },
          { ...order, destination: { kind: "star" as const, id: "other" } },
          { ...order, shipId: ShipIdSchema.parse("other") },
          { ...order, destination: { kind: "planet" as const, id: away.id } },
          { ...order, playerId: bob },
        ]
        for (const candidate of invalid) {
          expect(resolveTurn({ ...state, unloadOrders: [candidate] }, createSeededRng(seed)).unloads).toStrictEqual([])
        }
        expect(resolveTurn({ ...state, unloadShips: [] }, createSeededRng(seed)).unloads).toStrictEqual([])
        expect(
          resolveTurn(
            {
              ...state,
              loadOrders: [
                { id: order.id, shipId: ship.id, playerId: alice, planetId: planet.id, items: [{ id: first, pile: Pile.PICKUP }] },
              ],
            },
            createSeededRng(seed),
          ).unloads,
        ).toStrictEqual([])
        expect(unloadPiles(ship, bob, station, bob)).toStrictEqual([])
        expect(canUnload({ ...order, pile: Pile.DROP_OFF }, bob, ship, alice)).toBe(false)
        expect(unloadPiles(ship, alice, sun, null)).toStrictEqual([])
        expect(canUnload({ ...order, shipId: ShipIdSchema.parse("other") }, alice, ship, alice)).toBe(false)
        expect(unloadPiles(ship, alice, station, alice)).toStrictEqual([Pile.DROP_OFF, Pile.PICKUP])
        expect(unloadPiles(ship, alice, station, bob)).toStrictEqual([Pile.DROP_OFF])
        expect(unloadPiles(ship, alice, station, null)).toStrictEqual([])
        expect(unloadPiles(ship, alice, station, undefined)).toStrictEqual([])
        expect(unloadPiles(ship, alice, { kind: "planet", id: away.id }, alice)).toStrictEqual([])
        expect(unloadPiles(sunShip, alice, { kind: "star", id: "other" }, null)).toStrictEqual([])
        expect(canUnload({ ...delivery, pile: Pile.PICKUP }, alice, sunShip, undefined)).toBe(false)
        expect(canUnload(order, alice, ship, bob)).toBe(false)
        expect(canUnload({ ...order, pile: Pile.DROP_OFF }, alice, ship, bob)).toBe(true)
      }),
    )
  })
})
