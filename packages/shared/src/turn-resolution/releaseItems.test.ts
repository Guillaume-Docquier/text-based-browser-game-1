import { Assert } from "@guillaume-docquier/tools-ts"
import { assert, integer, property } from "fast-check"
import { describe, it, expect } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { ItemIdSchema, Pile } from "#shared/domain/world/Item.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { canReleaseItems, type ReleaseItem } from "#shared/domain/world/ReleaseOrder.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "./resolveTurn.ts"
import type { TurnState } from "./TurnState.ts"

describe("release settlement", () => {
  it("should meet TR-0014 When a release resolves, move only the selected items, preserving identities and contributors. Items entering pickup on N are first eligible to load on N+1.", () => {
    assert(
      property(integer({ min: 2, max: 30 }), integer({ min: 2, max: 30 }), integer(), (turn, count, seed) => {
        // Arrange
        const owner = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
        const planet = createPlanetStub({ id: "source", ownerPlayerId: owner })
        const items = Array.from({ length: count }, (_, i) => ({
          id: ItemIdSchema.parse("metal-" + i),
          producedTurn: turn - 1,
          planetId: planet.id,
          pile: Pile.DROP_OFF,
        }))
        const chosen = items.filter((_, i) => i % 3 !== 1)
        const orders = chosen.map((item) => ({ playerId: owner, planetId: planet.id, itemIds: [item.id] }))
        const state: TurnState = {
          refining: [],
          unloadOrders: [],
          unloadShips: [],
          loadShips: [],
          loadItems: [],
          loadOrders: [],
          gameId: GameIdSchema.parse(1),
          turn,
          players: [{ id: owner }],
          planets: [planet],
          releaseItems: items,
          releaseOrders: orders,
          mines: [],
          buildings: [],
          shipMoves: [],
          claims: [],
          constructionOrders: [],
          shipbuildOrders: [],
        }
        const rng = createSeededRng(seed),
          initial = rng.getState(),
          before = structuredClone(state)
        // Act
        const result = resolveTurn(state, rng)
        const replay = resolveTurn(
          { ...state, releaseOrders: orders.toReversed(), releaseItems: items.toReversed() },
          createSeededRng(seed),
        )
        // Assert
        expect(result.releasedItemIds).toStrictEqual(chosen.map((item) => item.id).sort())
        expect(result.creditChanges.size).toBe(0)
        expect(result).toStrictEqual(replay)
        expect(rng.getState()).toStrictEqual(initial)
        expect(state).toStrictEqual(before)
        const [first, second] = items
        Assert.isDefined(first)
        Assert.isDefined(second)
        const selection = { playerId: owner, planetId: planet.id, itemIds: [first.id, second.id] }
        const byId = new Map(items.map((item) => [item.id, item]))
        expect(canReleaseItems(selection, { owner, turn, items: byId, committed: new Set([first.id]) })).toBe(false)
        for (const bad of [
          { ...first, pile: Pile.PICKUP },
          { ...first, planetId: null },
          { ...first, producedTurn: turn },
        ] satisfies ReleaseItem[]) {
          const invalid = { ...state, releaseOrders: [selection], releaseItems: [bad, second] }
          expect(resolveTurn(invalid, createSeededRng(seed)).releasedItemIds).toStrictEqual([])
        }
        for (const ids of [[], [first.id, first.id], [first.id, ItemIdSchema.parse("missing")]]) {
          expect(canReleaseItems({ ...selection, itemIds: ids }, { owner, turn, items: byId, committed: new Set() })).toBe(false)
        }
        expect(canReleaseItems(selection, { owner: null, turn, items: byId, committed: new Set() })).toBe(false)
      }),
    )
  })
})
