import { Result } from "@guillaume-docquier/tools-ts"
import { assert, constantFrom, integer, property } from "fast-check"
import { describe, expect, it } from "vitest"
import { GameId } from "#shared/domain/games/GameId.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { ConstructionOrder } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { BuildOrderError, validateBuildOrder } from "#shared/game-rules/buildings/buildOrderRules.ts"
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
      buildings: planets.flatMap(({ buildings }) => buildings),
      constructionOrders: [],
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

  it("TR-BLD-0002 A build order adds the building on the target planet hex.", () => {
    assert(
      property(
        constantFrom(BuildingType.TRADE_CENTER, BuildingType.SHIPYARD, BuildingType.MINE, BuildingType.REFINERY),
        integer({ min: 2, max: 19 }),
        (type, area) => {
          // Arrange
          const { order, gameState, player, planet: targetPlanet } = constructionOnPlanetWithCommandCenter(type, area)
          const firstPlanet = createPlanetStub({ ownerPlayerId: player.id, area: 19 })

          // Act
          const delta = resolveTurn(
            {
              ...gameState,
              planets: [firstPlanet, targetPlanet],
              constructionOrders: [order],
            },
            createSeededRng(),
          )

          // Assert
          expect(delta.constructedBuildings.map(({ planetId, area, type }) => ({ planetId, area, type }))).toStrictEqual([
            { planetId: targetPlanet.id, area, type },
          ])
        },
      ),
    )
  })

  it("TR-BLD-0003 A build order subtracts the credits cost from the submitting player's credits.", () => {
    assert(
      property(integer({ min: 7, max: 1000 }), (credits) => {
        // Arrange
        const { order, gameState, player: submittingPlayer } = constructionOnPlanetWithCommandCenter(BuildingType.MINE, 2, credits)
        const otherPlayer = createPlayerStub({ credits: 100 })

        // Act
        const delta = resolveTurn(
          {
            ...gameState,
            players: [otherPlayer, submittingPlayer],
            constructionOrders: [order],
          },
          createSeededRng(),
        )

        // Assert
        expect(delta.players).toStrictEqual<typeof delta.players>(
          new Map([[order.playerId, { id: order.playerId, creditsDelta: CreditsDelta.create(-7) }]]),
        )
      }),
    )
  })

  it("TR-BLD-0004 A build order cannot build a Command Center.", () => {
    // Arrange
    const { order, gameState, planet, player } = constructionOnPlanetWithCommandCenter(BuildingType.COMMAND_CENTER)

    // Act
    const validation = validateBuildOrder(order, {
      playerId: player.id,
      credits: player.credits,
      planet,
      buildings: gameState.buildings,
      orders: [],
    })

    // Assert
    expect(validation).toStrictEqual(Result.Failure(BuildOrderError.BUILDING_NOT_BUILDABLE))
  })

  it("TR-TC-0005 A Trade Center costs 5 credits to build.", () => {
    // Arrange
    const { order, gameState } = constructionOnPlanetWithCommandCenter(BuildingType.TRADE_CENTER)

    // Act
    const delta = resolveTurn({ ...gameState, constructionOrders: [order] }, createSeededRng())

    // Assert
    expect(delta.players.get(order.playerId)?.creditsDelta).toBe(-5)
  })

  it("TR-SY-0006 A Shipyard costs 10 credits to build.", () => {
    // Arrange
    const { order, gameState } = constructionOnPlanetWithCommandCenter(BuildingType.SHIPYARD)

    // Act
    const delta = resolveTurn({ ...gameState, constructionOrders: [order] }, createSeededRng())

    // Assert
    expect(delta.players.get(order.playerId)?.creditsDelta).toBe(-10)
  })

  it("TR-MINE-0007 A Mine costs 7 credits to build.", () => {
    // Arrange
    const { order, gameState } = constructionOnPlanetWithCommandCenter(BuildingType.MINE)

    // Act
    const delta = resolveTurn({ ...gameState, constructionOrders: [order] }, createSeededRng())

    // Assert
    expect(delta.players.get(order.playerId)?.creditsDelta).toBe(-7)
  })

  it("TR-REF-0008 A Refinery costs 12 credits to build.", () => {
    // Arrange
    const { order, gameState } = constructionOnPlanetWithCommandCenter(BuildingType.REFINERY)

    // Act
    const delta = resolveTurn({ ...gameState, constructionOrders: [order] }, createSeededRng())

    // Assert
    expect(delta.players.get(order.playerId)?.creditsDelta).toBe(-12)
  })
})

function constructionOnPlanetWithCommandCenter(
  buildingType: BuildingType,
  area = 2,
  credits = 100,
): {
  order: ConstructionOrder
  gameState: Omit<GameState, "constructionOrders">
  planet: Planet
  player: ReturnType<typeof createPlayerStub>
} {
  const player = createPlayerStub({ credits })
  const { planet, buildings } = planetWithTradeCenters(player.id, 0, 19)
  const gameId = GameId.create(1)
  const turn = TurnNumber.create(1)
  return {
    order: {
      gameId,
      turn,
      id: OrderId.create(),
      playerId: player.id,
      type: OrderType.BUILD_STRUCTURE,
      planetId: planet.id,
      area: AreaNumber.create(area),
      buildingType,
    },
    gameState: { gameId, turn, players: [player, createPlayerStub()], planets: [planet], buildings },
    planet,
    player,
  }
}

function planetWithTradeCenters(ownerPlayerId: PlayerId | null, count: number, area = 6): { planet: Planet; buildings: Building[] } {
  const planet = createPlanetStub({ ownerPlayerId, area })
  const buildingTypes = [BuildingType.COMMAND_CENTER, ...Array.from({ length: count }, () => BuildingType.TRADE_CENTER)]
  const buildings = buildingTypes.map((type, index) => ({
    type,
    id: BuildingId.create(),
    planetId: planet.id,
    area: AreaNumber.create(index + 1),
  }))
  return { planet, buildings }
}
