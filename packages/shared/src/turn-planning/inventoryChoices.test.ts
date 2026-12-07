import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { AcceptedOrderSchema, SubmitOrderSchema } from "#shared/domain/orders/Order.ts"
import type { OrderFacts } from "#shared/domain/orders/orderRules.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BUILDING_DEFINITIONS, type BuildingDefinitions } from "#shared/domain/world/buildings/buildingDefinitions.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ALLOY_RECIPE } from "#shared/domain/world/refiningRecipe.ts"
import { ShipSchema } from "#shared/domain/world/ships/Ship.ts"
import { SUN_ID } from "#shared/domain/world/Sol.ts"
import { createLocatedMetalStub } from "#shared/domain/world/warehouse.stub.ts"
import { LocatedItemSchema, type LocatedItem } from "#shared/domain/world/warehouse.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { resolveTurn } from "#shared/turn-resolution/resolveTurn.ts"
import { createTurnStateStub } from "#shared/turn-resolution/TurnState.stub.ts"
import { planTurn } from "./planTurn.ts"

const playerId = createPlayerStub().id
const bob = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002" }).id
const planet = createPlanetStub({ id: "colony", ownerPlayerId: playerId })
const refinery = createBuildingStub({ planetId: planet.id, type: "REFINERY" })
const ship = ShipSchema.parse({ id: "T", type: "TRANSPORT", planetId: planet.id, starId: null, trip: null, ownerPlayerId: playerId })
const cargo = { kind: "cargo", shipId: ship.id } as const
const metals = ["1", "2", "3", "4", "5", "6"].map((id) => createLocatedMetalStub(id, planet.id, bob, { ownerPlayerId: playerId }))
const sample = createLocatedMetalStub("sample", planet.id, playerId)
const facts: OrderFacts = {
  gameId: GameIdSchema.parse(1),
  turn: 2,
  playerId,
  balance: "100",
  planets: [planet],
  buildings: [refinery],
  ships: [ship],
  items: metals,
  bodies: [
    { kind: "planet", id: planet.id, name: "Home", coordinates: "0", x: 0, y: 0 },
    { kind: "star", id: SUN_ID, name: "Sun", coordinates: "1", x: 5, y: 0 },
  ],
}
const refine = { type: "refining", buildingId: refinery.id, output: "owner" } as const
const transfer = { type: "load", shipId: ship.id } as const
const release = { type: "release", planetId: planet.id } as const
const identity = { id: "00000000-0000-4000-8000-000000000010", gameId: facts.gameId, playerId, turn: facts.turn }

describe("warehouse planning", () => {
  it("should meet PLAN-0008 Refining lists eligible owned metals at the refinery. Items selected in the current draft remain available for removal when the recipe limit is reached.", () => {
    // Arrange
    const [first] = metals
    Assert.isDefined(first)
    const committed = AcceptedOrderSchema.parse({ ...identity, payload: { ...release, itemIds: [first.id] } })
    const incoming = { ...sample, id: sample.id, location: cargo }
    const inputIds = metals.slice(1).map((m) => m.id)
    const draft = inputIds.slice(0, 4)
    const repeated = draft[1]
    Assert.isDefined(repeated)
    const notMetal = {
      ...sample,
      id: LocatedItemSchema.parse({ ...sample, id: "alloy" }).id,
      type: "ALLOY",
      refinerPlayerId: playerId,
      components: [sample],
    } as const
    const items = [
      ...metals,
      incoming,
      createLocatedMetalStub("foreign", planet.id, bob),
      LocatedItemSchema.parse({ ...sample, id: "public", ownerPlayerId: null }),
      LocatedItemSchema.parse({ ...sample, id: "new", producedTurn: facts.turn }),
      LocatedItemSchema.parse(notMetal),
    ]
    const plan = planTurn({ ...facts, items }, [committed])
    // Act
    const initial = plan.inventoryChoices(refine)
    const full = plan.inventoryChoices({ ...refine, itemIds: draft })
    const removed = plan.inventoryChoices({ ...refine, itemIds: draft.slice(1) })
    // Assert
    expect(initial).toStrictEqual({ itemIds: inputIds, selectedItemIds: [], limit: 4, outputs: ["owner", "public"] })
    expect(full).toStrictEqual({ ...initial, itemIds: draft, selectedItemIds: draft })
    expect(removed).toStrictEqual({ ...initial, selectedItemIds: draft.slice(1) })
    expect(plan.evaluate({ ...refine, itemIds: [...draft.slice(1), repeated] })).toStrictEqual(Result.Failure("ITEM_COUNT"))
    expect(plan.evaluate({ ...refine, itemIds: [...draft.slice(1), incoming.id] })).toStrictEqual(Result.Failure("ITEM_UNAVAILABLE"))
    expect(plan.evaluate({ ...refine, itemIds: metals.slice(0, 4).map((m) => m.id) })).toStrictEqual(Result.Failure("ITEM_RESERVED"))
  })

  it("should meet PLAN-0009 A refinery uses its building's recipe count for input choices, validation and alloy creation. An existing alloy retains its original components.", () => {
    // Arrange
    const definitions: BuildingDefinitions = {
      ...BUILDING_DEFINITIONS,
      REFINERY: { ...BUILDING_DEFINITIONS.REFINERY, actions: [{ type: "refining", recipe: { ...ALLOY_RECIPE, inputCount: 2 } }] },
    }
    const two = metals.slice(0, 2).map((m) => m.id)
    const old = LocatedItemSchema.parse({ ...sample, type: "ALLOY", refinerPlayerId: bob, components: metals.slice(0, 4) })
    const submission = SubmitOrderSchema.parse({ gameId: facts.gameId, turn: facts.turn, payload: { ...refine, itemIds: two } })
    const order = AcceptedOrderSchema.parse({ ...submission, ...identity })
    // Act
    const plan = planTurn(facts, [], definitions)
    const preview = plan.evaluate(order.payload)
    const defaultPreview = planTurn(facts, []).evaluate(order.payload)
    const state = createTurnStateStub({
      ...facts,
      players: [{ id: playerId }],
      planets: [planet],
      logistics: { ...facts, orders: [order] },
    })
    const settled = resolveTurn(state, createSeededRng(), definitions)
    // Assert
    expect(plan.inventoryChoices(refine).limit).toBe(2)
    expect(defaultPreview).toStrictEqual(Result.Failure("ITEM_COUNT"))
    Assert.isSuccess(preview)
    expect(settled.inventoryEffects).toStrictEqual(preview.value.effects)
    const [production] = settled.inventoryEffects
    Assert.isTrue(production?.type === "refineItems")
    expect(production.item.components.map((m) => m.id)).toStrictEqual(two)
    expect(production.item.ownerPlayerId).toBe(playerId)
    Assert.isTrue(old.type === "ALLOY")
    expect(old.components).toHaveLength(4)
  })

  it("should meet PLAN-0010 A load reserves the ship action, the selected items and one cargo slot per item. Only a public item's transfer requires a claim.", () => {
    // Arrange
    const personal = createLocatedMetalStub("own", planet.id, bob, { ownerPlayerId: playerId })
    const publicUnit = createLocatedMetalStub("public", planet.id, bob, { ownerPlayerId: null })
    const other = createLocatedMetalStub("other", planet.id, bob)
    const localFacts = { ...facts, items: [personal, publicUnit, other] }
    const order = AcceptedOrderSchema.parse({ ...identity, payload: { ...transfer, itemIds: [publicUnit.id, personal.id] } })
    const plan = planTurn(localFacts, [])
    // Act
    const candidate = plan.evaluate(order.payload)
    const accepted = planTurn(localFacts, [order])
    // Assert
    expect(plan.inventoryChoices(transfer)).toStrictEqual({
      itemIds: [personal.id, publicUnit.id],
      limit: 4,
      selectedItemIds: [],
      outputs: [],
    })
    expect(plan.inventoryChoices({ ...transfer, shipId: ShipSchema.shape.id.parse("missing") }).itemIds).toStrictEqual([])
    expect(accepted.inventoryChoices(transfer).itemIds).toStrictEqual([])
    expect(accepted.evaluate({ ...release, itemIds: [personal.id] })).toStrictEqual(Result.Failure("ITEM_RESERVED"))
    expect(candidate).toStrictEqual(
      Result.Success({
        reservations: { cost: 0, itemIds: [personal.id, publicUnit.id], slots: 2, shipId: ship.id },
        effects: [
          { type: "transferItem", itemId: personal.id, from: personal.location, to: cargo, ownerPlayerId: playerId },
          {
            type: "transferItem",
            itemId: publicUnit.id,
            from: publicUnit.location,
            to: cargo,
            ownerPlayerId: playerId,
            claim: { type: "item", itemId: publicUnit.id },
          },
        ],
      }),
    )
    expect(plan.evaluate({ ...transfer, itemIds: [other.id] })).toStrictEqual(Result.Failure("ITEM_UNAVAILABLE"))
    const full = planTurn(
      { ...localFacts, items: [...localFacts.items, ...metals.slice(0, 4).map((item) => ({ ...item, location: cargo }))] },
      [],
    )
    expect(full.inventoryChoices(transfer).itemIds).toStrictEqual([])
    expect(full.evaluate({ ...transfer, itemIds: [personal.id] })).toStrictEqual(Result.Failure("ITEM_COUNT"))
  })

  it("should meet TR-0016 When a load resolves, move only the awarded items from the warehouse to the ship, preserving identity and history. Increase departure mass only by those itemsâ€™ mass, so the next trip uses the new speed.", () => {
    // Arrange
    const cargoMetal = { ...sample, location: cargo }
    const order = { type: "movement", shipId: ship.id, destination: { kind: "star", id: SUN_ID } } as const
    const before = planTurn(facts, [])
    const after = planTurn({ ...facts, turn: 3, items: [cargoMetal] }, [])
    // Act
    const empty = before.evaluate(order)
    const loaded = after.evaluate(order)
    // Assert
    Assert.isSuccess(empty)
    Assert.isSuccess(loaded)
    expect(empty.value.effects[0]).toMatchObject({ type: "depart", route: { speed: 4 } })
    expect(loaded.value.effects[0]).toMatchObject({ type: "depart", route: { speed: Math.sqrt(64 / 5) } })
  })

  it("should meet PLAN-0011 A home unload offers owner or public custody. A visitor delivers to the colony owner. The Sun offers public delivery and keeps delivered items.", () => {
    // Arrange
    const unit = { ...sample, location: cargo }
    const unload = { type: "unload", shipId: ship.id, itemIds: [unit.id] } as const
    const localFacts = { ...facts, items: [unit] }
    const host = planTurn(localFacts, [])
    const guest = planTurn({ ...localFacts, planets: [{ ...planet, ownerPlayerId: bob }] }, [])
    const sun = planTurn({ ...localFacts, ships: [{ ...ship, starId: SUN_ID, planetId: null }] }, [])
    // Act & Assert
    expect(host.inventoryChoices(unload).outputs).toStrictEqual(["owner", "public"])
    expect(guest.inventoryChoices(unload).outputs).toStrictEqual(["owner"])
    expect(sun.inventoryChoices(unload).outputs).toStrictEqual(["public"])
    expect(guest.evaluate({ ...unload, itemIds: [unit.id], output: "public" })).toStrictEqual(Result.Failure("OUTPUT_UNAVAILABLE"))
    expect(sun.inventoryChoices(transfer).itemIds).toStrictEqual([])
    const delivered: LocatedItem = { ...unit, location: { kind: "sun" }, ownerPlayerId: null, delivery: { turn: facts.turn, playerId } }
    expect(planTurn({ ...localFacts, items: [delivered] }, []).inventoryChoices(transfer).itemIds).toStrictEqual([])
  })

  it("should reject unavailable actors, sources, destinations and items instead of transferring any part of an invalid instruction", () => {
    // Arrange
    const [first] = metals
    Assert.isDefined(first)
    const load = { ...transfer, itemIds: [first.id] }
    const unload = { type: "unload", shipId: ship.id, itemIds: [first.id], output: "owner" } as const
    const otherPlanet = createPlanetStub({ id: "far", ownerPlayerId: bob })
    const otherShip = { ...ship, id: ShipSchema.shape.id.parse("B"), ownerPlayerId: bob }
    const empty = planTurn({ ...facts, items: [] }, [])
    const remote = planTurn({ ...facts, ships: [{ ...ship, planetId: otherPlanet.id }], planets: [planet, otherPlanet] }, [])
    const foreign = planTurn({ ...facts, ships: [otherShip], planets: [{ ...planet, ownerPlayerId: bob }] }, [])
    // Act & Assert
    expect(remote.evaluate(load)).toStrictEqual(Result.Failure("ITEM_UNAVAILABLE"))
    expect(empty.evaluate({ ...unload, itemIds: [first.id] })).toStrictEqual(Result.Failure("ITEM_COUNT"))
    expect(foreign.evaluate({ ...load, shipId: otherShip.id })).toStrictEqual(Result.Failure("INVENTORY_UNAVAILABLE"))
    expect(foreign.inventoryChoices(refine).itemIds).toStrictEqual([])
    expect(planTurn(facts, []).evaluate({ ...load, itemIds: [first.id, first.id] })).toStrictEqual(Result.Failure("ITEM_COUNT"))
    const unowned = planTurn({ ...facts, planets: [{ ...planet, ownerPlayerId: null }] }, [])
    expect(unowned.evaluate(load)).toStrictEqual(Result.Failure("INVENTORY_UNAVAILABLE"))
    const newMetal = planTurn({ ...facts, items: [{ ...first, producedTurn: facts.turn }] }, [])
    expect(newMetal.inventoryChoices(transfer).itemIds).toStrictEqual([])
    const elsewhere = planTurn({ ...facts, items: [{ ...first, location: { kind: "warehouse", planetId: otherPlanet.id } }] }, [])
    expect(elsewhere.inventoryChoices(release).itemIds).toStrictEqual([])
  })
})
