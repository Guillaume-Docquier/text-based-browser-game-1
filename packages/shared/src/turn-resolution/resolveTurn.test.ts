import { assert, property, integer, constantFrom } from "fast-check"
import { describe, expect, it } from "vitest"
import { GameId } from "#shared/domain/games/GameId.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import type { GameState } from "#shared/turn-resolution/GameState.ts"
import { resolveTurn } from "#shared/turn-resolution/resolveTurn.ts"

describe("resolveTurn", () => {
  it("TR-TC-0001 Every Trade Center gives its owner 5 credits.", () => {
    // Arrange
    const alice = createPlayerStub()
    const bob = createPlayerStub()
    const carol = createPlayerStub()
    const dave = createPlayerStub()
    const planets = [
      planetWithTradeCenters(alice.id, 2),
      planetWithTradeCenters(alice.id, 1),
      planetWithTradeCenters(alice.id, 0),
      planetWithTradeCenters(bob.id, 1),
      planetWithTradeCenters(carol.id, 0),
      planetWithTradeCenters(null, 2),
      planetWithTradeCenters(null, 0),
    ]
    const gameState = {
      gameId: GameId.create(1),
      turn: TurnNumber.create(1),
      players: [alice, bob, carol, dave],
      planets: planets.map(({ planet }) => planet),
      orders: [],
      buildings: planets.flatMap(({ buildings }) => buildings),
    }

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([
        [alice.id, { id: alice.id, creditsDelta: CreditsDelta.create(15) }],
        [bob.id, { id: bob.id, creditsDelta: CreditsDelta.create(5) }],
      ]),
    )
  })
})

function planetWithTradeCenters(ownerPlayerId: PlayerId | null, count: number): { planet: Planet; buildings: Building[] } {
  const planet = createPlanetStub({ ownerPlayerId, area: 6 })
  const buildingTypes = [BuildingType.COMMAND_CENTER, ...Array.from({ length: count }, () => BuildingType.TRADE_CENTER)]
  const buildings = buildingTypes.map((type, index) => ({
    type,
    id: BuildingId.create(),
    planetId: planet.id,
    area: AreaNumber.create(index + 1),
  }))
  return { planet, buildings }
}

describe("construction orders", () => {
  it("TR-BLD-0002 A build order adds the building on the target planet hex.", () => {
    assert(
      property(
        integer({ min: 2, max: 19 }),
        constantFrom(BuildingType.TRADE_CENTER, BuildingType.SHIPYARD, BuildingType.MINE, BuildingType.REFINERY),
        (area, type) => {
          // Arrange
          const { gameState, order } = constructionTurn(type, area)
          const other = planetWithTradeCenters(order.playerId, 0)

          // Act
          const delta = resolveTurn(
            { ...gameState, planets: [other.planet, ...gameState.planets], buildings: [...other.buildings, ...gameState.buildings] },
            createSeededRng(),
          )

          // Assert
          expect(delta.constructedBuildings).toStrictEqual([{ type, planetId: order.planetId, area }])
        },
      ),
    )
  })

  it("TR-BLD-0003 A build order subtracts the credits cost from the submitting player's credits.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: Credits.create(100) })
    const first = constructionTurn(BuildingType.REFINERY, 2, alice)
    const third = constructionTurn(BuildingType.MINE, 3, alice)
    const second = constructionTurn(BuildingType.SHIPYARD)
    const claim = {
      id: OrderId.create(),
      gameId: first.order.gameId,
      playerId: alice.id,
      turn: first.order.turn,
      type: OrderType.CLAIM_PLANET,
      shipId: ShipId.create(),
    }
    const state = {
      ...first.gameState,
      planets: [...second.gameState.planets, ...first.gameState.planets, ...third.gameState.planets],
      players: [...first.gameState.players, ...second.gameState.players],
      buildings: [...first.gameState.buildings, ...second.gameState.buildings, ...third.gameState.buildings],
      orders: [second.order, first.order, claim, third.order],
    }

    // Act
    const delta = resolveTurn(state, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual(
      new Map([
        [first.order.playerId, { id: first.order.playerId, creditsDelta: -19 }],
        [second.order.playerId, { id: second.order.playerId, creditsDelta: -10 }],
      ]),
    )
  })

  it("TR-BLD-0004 A build order cannot build a Command Center.", () => {
    // Arrange
    const { gameState } = constructionTurn(BuildingType.COMMAND_CENTER)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.constructedBuildings).toStrictEqual([])
    expect(delta.players).toStrictEqual(new Map())
  })

  it("TR-TC-0005 A Trade Center costs 5 credits to build.", () => {
    // Arrange
    const { gameState, order } = constructionTurn(BuildingType.TRADE_CENTER)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players.get(order.playerId)?.creditsDelta).toBe(-5)
  })

  it("TR-SY-0006 A Shipyard costs 10 credits to build.", () => {
    // Arrange
    const { gameState, order } = constructionTurn(BuildingType.SHIPYARD)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players.get(order.playerId)?.creditsDelta).toBe(-10)
  })

  it("TR-MINE-0007 A Mine costs 7 credits to build.", () => {
    // Arrange
    const { gameState, order } = constructionTurn(BuildingType.MINE)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players.get(order.playerId)?.creditsDelta).toBe(-7)
  })

  it("TR-REF-0008 A Refinery costs 12 credits to build.", () => {
    // Arrange
    const { gameState, order } = constructionTurn(BuildingType.REFINERY)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players.get(order.playerId)?.creditsDelta).toBe(-12)
  })
})

function constructionTurn(
  buildingType: BuildingType,
  area = 2,
  player = createPlayerStub({ credits: Credits.create(100) }),
): { gameState: GameState; order: Extract<Order, { type: typeof OrderType.BUILD_STRUCTURE }> } {
  const { planet, buildings } = planetWithTradeCenters(player.id, 0)
  const gameId = GameId.create(1)
  const turn = TurnNumber.create(1)
  const order = {
    id: OrderId.create(),
    type: OrderType.BUILD_STRUCTURE,
    playerId: player.id,
    planetId: planet.id,
    buildingType,
    area: AreaNumber.create(area),
    gameId,
    turn,
  }
  return { gameState: { gameId, turn, planets: [{ ...planet, area: 19 }], players: [player], buildings, orders: [order] }, order }
}
