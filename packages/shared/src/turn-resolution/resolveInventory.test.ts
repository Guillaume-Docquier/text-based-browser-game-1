import { Assert, Range } from "@guillaume-docquier/tools-ts"
import { assert, integer, property } from "fast-check"
import { describe, expect, it } from "vitest"
import { OrderIdSchema, type AcceptedOrder, type Order } from "#shared/domain/orders/Order.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ShipSchema } from "#shared/domain/world/ships/Ship.ts"
import { SUN_ID } from "#shared/domain/world/Sol.ts"
import { createLocatedMetalStub } from "#shared/domain/world/warehouse.stub.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "./resolveTurn.ts"
import { createTurnStateStub } from "./TurnState.stub.ts"

const alice = createPlayerStub().id
const bob = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002" }).id
const home = createPlanetStub({ id: "home", ownerPlayerId: alice })
const yard = createBuildingStub({ planetId: home.id, type: "REFINERY", site: 2 })
const a = ShipSchema.parse({ id: "A", type: "TRANSPORT", ownerPlayerId: alice, planetId: home.id, starId: null, trip: null })
const b = { ...a, id: ShipSchema.shape.id.parse("B"), ownerPlayerId: bob }
const warehouse = { kind: "warehouse", planetId: home.id } as const
const base = createTurnStateStub({
  turn: 3,
  players: [
    { id: alice, balance: "100" },
    { id: bob, balance: "100" },
  ],
  planets: [home],
})
function accepted(playerId: typeof alice, payload: Order, ordinal = 1): AcceptedOrder {
  return {
    gameId: base.gameId,
    turn: base.turn,
    playerId,
    payload,
    id: OrderIdSchema.parse("00000000-0000-4000-8000-00000000000" + ordinal),
  }
}

describe("warehouse settlement", () => {
  it("should meet TR-0015 When different players request the same public warehouse item, choose one eligible requesting ship at random for that item independently of submission time. Load uncontested items that still fit even if another selected item was lost.", () => {
    assert(
      property(integer(), (seed) => {
        // Arrange
        const items = ["x", "y", "z", "w"].map((id) => createLocatedMetalStub(id, home.id, alice, { ownerPlayerId: null }))
        const [x, y, z, w] = items
        Assert.isDefined(x)
        Assert.isDefined(y)
        Assert.isDefined(z)
        Assert.isDefined(w)
        const orders = [
          accepted(alice, { type: "load", shipId: a.id, itemIds: [z.id, x.id, y.id] }),
          accepted(bob, { type: "load", shipId: b.id, itemIds: [w.id, y.id, x.id] }, 2),
        ]
        const logistics = { items, ships: [a, b], orders, buildings: [] }
        const before = structuredClone(logistics)
        const rng = createSeededRng(seed)
        const oracle = createSeededRng(seed)
        const draw = (): typeof a => {
          const winner = [a, b][oracle.int(Range.integer({ min: 0, max: 1 }))]
          Assert.isDefined(winner)
          return winner
        }
        const expected = [
          [w, b],
          [x, draw()],
          [y, draw()],
          [z, a],
        ] as const
        // Act
        const result = resolveTurn({ ...base, ...logistics }, rng)
        // Assert
        expect(result.inventoryEffects).toStrictEqual(
          expected.map(([item, ship]) => ({
            type: "transferItem",
            itemId: item.id,
            from: warehouse,
            to: { kind: "cargo", shipId: ship.id },
            ownerPlayerId: ship.ownerPlayerId,
            claim: { type: "item", itemId: item.id },
          })),
        )
        expect(rng.getState()).toStrictEqual(oracle.getState())
        expect(
          resolveTurn(
            {
              ...base,
              players: base.players.toReversed(),
              ...logistics,
              orders: orders.toReversed(),
              items: items.toReversed(),
            },
            createSeededRng(seed),
          ),
        ).toStrictEqual(result)
        expect(logistics).toStrictEqual(before)
      }),
    )
  })

  it("should meet TR-0014 When a release resolves, make only the selected owned warehouse items public, preserving identities and contributors. Other players can first load them on N+1.", () => {
    // Arrange
    const metal = createLocatedMetalStub("m", home.id, bob, { ownerPlayerId: alice })
    const release = accepted(alice, { type: "release", planetId: home.id, itemIds: [metal.id] })
    const pickup = accepted(bob, { type: "load", shipId: b.id, itemIds: [metal.id] }, 2)
    const logistics = { items: [metal], ships: [b], orders: [release, pickup], buildings: [] }
    const rng = createSeededRng()
    const before = rng.getState()
    // Act
    const now = resolveTurn({ ...base, ...logistics }, rng)
    const next = resolveTurn(
      { ...base, turn: 4, ...logistics, items: [{ ...metal, ownerPlayerId: null }], orders: [{ ...pickup, turn: 4 }] },
      rng,
    )
    // Assert
    expect(now.inventoryEffects).toStrictEqual([
      { type: "transferItem", itemId: metal.id, from: warehouse, to: warehouse, ownerPlayerId: null },
    ])
    expect(next.inventoryEffects).toStrictEqual([
      {
        type: "transferItem",
        itemId: metal.id,
        from: warehouse,
        to: { kind: "cargo", shipId: b.id },
        ownerPlayerId: bob,
        claim: { type: "item", itemId: metal.id },
      },
    ])
    expect(rng.getState()).toStrictEqual(before)
  })

  it("should meet TR-0017 When an unload resolves, move only its selected items with identities and contributor history intact. Remove their mass from the ship and use the resulting mass for its next move. Incoming items at a colony can first be targeted on the following turn.", () => {
    // Arrange
    const cargo = { kind: "cargo", shipId: b.id } as const
    const metal = createLocatedMetalStub("m", home.id, alice, { ownerPlayerId: bob, location: cargo })
    const unload = accepted(bob, { type: "unload", shipId: b.id, itemIds: [metal.id], output: "owner" })
    const logistics = { items: [metal], ships: [b], orders: [unload], buildings: [] }
    // Act
    const colony = resolveTurn({ ...base, ...logistics }, createSeededRng())
    const sun = resolveTurn(
      {
        ...base,
        ...logistics,
        ships: [{ ...b, planetId: null, starId: SUN_ID }],
        orders: [accepted(bob, { type: "unload", shipId: b.id, itemIds: [metal.id], output: "public" })],
      },
      createSeededRng(),
    )
    // Assert
    expect(colony.inventoryEffects).toStrictEqual([
      { type: "transferItem", itemId: metal.id, from: cargo, to: warehouse, ownerPlayerId: alice },
    ])
    expect(sun.inventoryEffects).toStrictEqual([
      {
        type: "transferItem",
        itemId: metal.id,
        from: cargo,
        to: { kind: "sun" },
        ownerPlayerId: null,
        delivery: { turn: 3, playerId: bob },
      },
    ])
  })

  it("should meet TR-0020 When a valid refinement resolves, consume only the recipe's distinct selected owned metals and create one identifiable alloy with the chosen owner. Inputs delivered or mined during N and alloy produced during N first become eligible for another action on N+1.", () => {
    // Arrange
    const haulHistory = [{ turn: 2, playerId: bob, distance: 1.25 }]
    const metals = ["a", "b", "c", "d", "e"].map((id) => createLocatedMetalStub(id, home.id, bob, { ownerPlayerId: alice, haulHistory }))
    const selected = metals.slice(1)
    const order = accepted(alice, {
      type: "refining",
      buildingId: yard.id,
      itemIds: selected.map((m) => m.id).toReversed(),
      output: "public",
    })
    const logistics = { items: metals, ships: [], buildings: [yard], orders: [order] }
    // Act
    const [refining] = resolveTurn({ ...base, ...logistics }, createSeededRng()).inventoryEffects
    // Assert
    Assert.isTrue(refining?.type === "refineItems")
    expect(refining.itemIds).toStrictEqual(selected.map((m) => m.id))
    expect(refining.item).toStrictEqual({
      id: "A-home-3-3",
      type: "ALLOY",
      mass: 1,
      originPlanetId: home.id,
      originSite: 2,
      producedTurn: 3,
      ownerPlayerId: null,
      refinerPlayerId: alice,
      haulHistory: [],
      location: warehouse,
      components: selected.map((m) => ({
        id: m.id,
        type: "METAL",
        mass: 1,
        producerPlayerId: bob,
        producedTurn: 1,
        originPlanetId: home.id,
        originSite: 1,
        haulHistory,
      })),
    })
  })

  it("should meet TR-0021 When a ship carries an alloy after refinement, append its actual LY only to that alloy’s own history. Its component histories stay as recorded at refinement.", () => {
    // Arrange
    const haulHistory = [{ turn: 2, playerId: alice, distance: 3 }]
    const items = ["m1", "m2", "m3", "m4"].map((id) => createLocatedMetalStub(id, home.id, alice, { haulHistory }))
    const order = accepted(alice, { type: "refining", buildingId: yard.id, itemIds: items.map((item) => item.id), output: "owner" })
    const [refining] = resolveTurn({ ...base, items, ships: [], orders: [order], buildings: [yard] }, createSeededRng()).inventoryEffects
    Assert.isTrue(refining?.type === "refineItems")
    const deliveryTrip = {
      origin: { kind: "planet" as const, id: home.id, name: "Home", coordinates: "0", x: 0, y: 0 },
      destination: { kind: "star" as const, id: SUN_ID, name: "Sun", coordinates: "1", x: 2, y: 0 },
      distance: 2,
      speed: 4,
      turns: 1,
      cost: 2,
    }
    // Act
    const hauling = resolveTurn(
      {
        ...base,
        turn: 4,
        ships: [b],
        bodies: [deliveryTrip.origin, deliveryTrip.destination],
        items: [{ ...refining.item, ownerPlayerId: bob, location: { kind: "cargo", shipId: b.id } }],
        orders: [{ ...accepted(bob, { type: "movement", shipId: b.id, destination: { kind: "star", id: SUN_ID } }), turn: 4 }],
      },
      createSeededRng(),
    )
    // Assert
    expect(hauling.haulLegs).toStrictEqual([{ itemId: refining.item.id, playerId: bob, distance: 2 }])
    expect(refining.item.components.map((m) => m.haulHistory)).toStrictEqual(items.map(() => haulHistory))
  })
})
