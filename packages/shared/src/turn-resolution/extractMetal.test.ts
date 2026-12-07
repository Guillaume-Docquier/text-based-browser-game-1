import { Assert } from "@guillaume-docquier/tools-ts"
import { assert, integer, property } from "fast-check"
import { describe, expect, it } from "vitest"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { OutputOwnership } from "#shared/domain/world/warehouse.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "./resolveTurn.ts"
import { createTurnStateStub } from "./TurnState.stub.ts"
import type { TurnState } from "./TurnState.ts"

function alternateOutput(index: number): OutputOwnership {
  return index % 2 === 0 ? "public" : "owner"
}
const alice = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
const bob = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000002")
const base = createTurnStateStub({
  turn: 7,
  players: [
    { id: alice, balance: "100" },
    { id: bob, balance: "100" },
  ],
})
function miningSites(
  mines: ReadonlyArray<Pick<TurnState["buildings"][number], "planetId" | "site"> & { output: OutputOwnership }>,
): Pick<TurnState, "buildings" | "settings"> {
  const buildings = mines.map((mine) => createBuildingStub({ ...mine, type: "MINE" }))
  return {
    buildings,
    settings: {
      mineOutputs: buildings.map((b, i) => {
        const mine = mines[i]
        Assert.isDefined(mine)
        return { mineId: b.id, output: mine.output }
      }),
    },
  }
}
describe("mine extraction", () => {
  it("should meet TR-0011 When a turn resolves, each eligible mine extracts up to its planet’s metal production from the shared remaining deposit. Total extraction cannot exceed the remaining deposit or make it negative.", () => {
    assert(
      property(
        integer({ min: 1, max: 20 }),
        integer({ min: 1, max: 5 }),
        integer({ min: 1, max: 5 }),
        integer(),
        (deposit, rate, count, seed) => {
          // Arrange
          const planet = createPlanetStub({
            id: "p",
            ownerPlayerId: alice,
            area: count + 1,
            metalProduction: rate,
            remainingMetalDeposit: deposit,
          })
          const mines = Array.from({ length: count }, (_, n) => ({
            planetId: planet.id,
            site: n + 1,
            output: alternateOutput(n),
          }))
          const state = { ...base, planets: [planet], ...miningSites(mines) }
          const before = structuredClone(state)
          const rng = createSeededRng(seed),
            initial = rng.getState()
          // Act
          const result = resolveTurn(state, rng)
          const replay = resolveTurn({ ...state, buildings: state.buildings.toReversed() }, createSeededRng(seed))
          // Assert
          expect(result).toStrictEqual(replay)
          expect(state).toStrictEqual(before)
          expect(rng.getState()).toStrictEqual(initial)
          const [batch] = result.metalBatches
          Assert.isDefined(batch)
          const items = batch.items
          const produced = Math.min(deposit, rate * count)
          expect(items).toHaveLength(produced)
          expect(batch.remainingMetalDeposit).toBe(deposit - produced)
          for (const mine of mines) {
            const share = Math.max(0, Math.min(rate, deposit - (mine.site - 1) * rate))
            expect(
              items
                .filter((item) => item.originSite === mine.site)
                .filter((item) => item.ownerPlayerId === { owner: alice, public: null }[mine.output]),
            ).toHaveLength(share)
          }
        },
      ),
    )
  })

  it("should meet TR-0012 When metal is extracted, each unit becomes one identifiable mass-one metal item in the warehouse with the owner selected for that mine and its producer recorded. Its first eligible turn for another order is the following turn.", () => {
    assert(
      property(integer({ min: 1, max: 100 }), integer({ min: 1, max: 5 }), integer(), (turn, rate, seed) => {
        // Arrange
        const p = createPlanetStub({ id: "visible", ownerPlayerId: alice, area: 2, metalProduction: rate, remainingMetalDeposit: 8 })
        const other = createPlanetStub({ id: "hidden", ownerPlayerId: bob, area: 2, metalProduction: 2, remainingMetalDeposit: 2 })
        const mine = { planetId: p.id, site: 1, output: "public" as const }
        const hidden = { planetId: other.id, site: 1, output: "owner" as const }
        const state = { ...base, turn, ...miningSites([mine]), planets: [p, other] }
        // Act
        const solo = resolveTurn(state, createSeededRng(seed)).metalBatches
        const mines = miningSites([hidden, mine])
        const publicMine = mines.settings.mineOutputs.filter((setting) => setting.output === "public")
        const command = createBuildingStub({ type: "COMMAND_CENTER", planetId: p.id, site: 0 })
        const mixedState = {
          ...state,
          planets: [p, other],
          buildings: [command, ...mines.buildings],
          settings: { mineOutputs: publicMine },
        }
        const mixed = resolveTurn(mixedState, createSeededRng(seed)).metalBatches
        // Assert
        const [batch] = solo
        Assert.isDefined(batch)
        expect(mixed.map((b) => b.planetId)).toStrictEqual([other.id, p.id])
        expect(mixed[0]?.items.map((item) => [item.ownerPlayerId, item.producerPlayerId])).toStrictEqual([
          [bob, bob],
          [bob, bob],
        ])
        expect(mixed[1]).toStrictEqual(batch)
        expect(batch.items).toStrictEqual(
          Array.from({ length: rate }, (_, i) => ({
            id: `M-visible-2-${turn}-${i + 1}`,
            mass: 1,
            type: "METAL",
            producerPlayerId: alice,
            originSite: 1,
            haulHistory: [],
            originPlanetId: p.id,
            producedTurn: turn,
            ownerPlayerId: null,
            location: { kind: "warehouse", planetId: p.id },
          })),
        )
        const following = resolveTurn({ ...state, turn: turn + 1 }, createSeededRng(seed)).metalBatches.flatMap((b) => b.items)
        expect(new Set([...batch.items, ...following].map((item) => item.id)).size).toBe(rate * 2)
      }),
    )
  })

  it("should meet TR-0013 When a deposit is exhausted, it remains at zero and its mine retains its hex. A mine in any starting home system or in Sol produces no metal.", () => {
    // Arrange
    const exhausted = createPlanetStub({ id: "exhausted", ownerPlayerId: alice, metalProduction: 4, remainingMetalDeposit: 0 })
    const home = createPlanetStub({ id: "home", ownerPlayerId: bob, metalProduction: 0, remainingMetalDeposit: 0 })
    const sol = createPlanetStub({ id: "earth", ownerPlayerId: alice, metalProduction: 0, remainingMetalDeposit: 0 })
    const unowned = createPlanetStub({ id: "unowned", metalProduction: 4, remainingMetalDeposit: 12 })
    const unused = createPlanetStub({ id: "no-mine", ownerPlayerId: alice, metalProduction: 4, remainingMetalDeposit: 20 })
    const planets = [exhausted, home, sol, unowned, unused]
    const mines = [exhausted, home, sol, unowned].map((p) => ({ planetId: p.id, site: 1, output: "public" as const }))
    const state = { ...base, planets, ...miningSites(mines) }
    const before = structuredClone(state)
    // Act & Assert
    expect(resolveTurn(state, createSeededRng()).metalBatches).toStrictEqual([])
    expect(state).toStrictEqual(before)
  })
})
