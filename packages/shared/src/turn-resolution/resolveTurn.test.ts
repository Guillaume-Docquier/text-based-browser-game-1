import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { tuple, constantFrom, integer, assert, property } from "fast-check"
import { describe, expect, it } from "vitest"
import { GameId } from "#shared/domain/games/GameId.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createBuildStructureOrderDetailsStub } from "#shared/domain/orders/details/BuildStructureOrderDetails.stub.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { BuildingIdSchema, BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import { resolveTurn } from "#shared/turn-resolution/resolveTurn.ts"
import type { GameState } from "./GameState.ts"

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

describe("construction resolution", () => {
  it("TR-BLD-0002 A build order adds the building on the target planet hex.", () => {
    assert(
      property(
        tuple(
          constantFrom(BuildingType.MINE, BuildingType.REFINERY, BuildingType.SHIPYARD, BuildingType.TRADE_CENTER),
          integer({ min: 2, max: 19 }),
        ),
        ([buildingType, area]) => {
          // Arrange
          const player = createPlayerStub({ credits: Credits.create(100) })
          const decoy = createPlanetStub()
          const first = createPlanetStub({ ownerPlayerId: player.id, area: 19 })
          const second = createPlanetStub({ ownerPlayerId: player.id, area: 19 })
          const gameId = GameId.create(1)
          const turn = TurnNumber.create(1)
          const firstId = OrderId.create()
          const secondId = OrderId.create()
          const state: GameState = {
            gameId,
            turn,
            players: [player],
            planets: [decoy, first, second],
            buildings: [first, second].map((planet) => ({
              id: BuildingId.create(),
              planetId: planet.id,
              area: AreaNumber.create(1),
              type: BuildingType.COMMAND_CENTER,
            })),
            orders: [
              {
                ...createBuildStructureOrderDetailsStub({ planetId: second.id, area: AreaNumber.create(area), buildingType }),
                id: firstId,
                gameId,
                turn,
                playerId: player.id,
              },
              {
                ...createBuildStructureOrderDetailsStub({
                  planetId: first.id,
                  area: AreaNumber.create(2),
                  buildingType: BuildingType.MINE,
                }),
                id: secondId,
                gameId,
                turn,
                playerId: player.id,
              },
            ],
          }
          // Act
          const delta = resolveTurn(state, createSeededRng())
          // Assert
          expect(delta.buildings).toStrictEqual([
            { id: typedParse(BuildingIdSchema, firstId), planetId: second.id, area: AreaNumber.create(area), type: buildingType },
            { id: typedParse(BuildingIdSchema, secondId), planetId: first.id, area: AreaNumber.create(2), type: BuildingType.MINE },
          ])
          expect(resolveTurn(state, createSeededRng())).toStrictEqual(delta)
          expect(state.buildings).toHaveLength(2)
        },
      ),
    )
  })

  it("TR-BLD-0003 A build order subtracts the credits cost from the submitting player's credits.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: Credits.create(100) })
    const bob = createPlayerStub({ credits: Credits.create(100) })
    const first = createPlanetStub({ ownerPlayerId: alice.id, area: 7 })
    const second = createPlanetStub({ ownerPlayerId: alice.id, area: 7 })
    const third = createPlanetStub({ ownerPlayerId: bob.id, area: 7 })
    const gameId = GameId.create(1)
    const turn = TurnNumber.create(1)
    const state: GameState = {
      gameId,
      turn,
      players: [alice, bob],
      planets: [first, second, third],
      buildings: [first, second, third].map((planet) => ({
        id: BuildingId.create(),
        planetId: planet.id,
        area: AreaNumber.create(1),
        type: BuildingType.COMMAND_CENTER,
      })),
      orders: [
        {
          ...createBuildStructureOrderDetailsStub({ planetId: first.id, buildingType: BuildingType.MINE }),
          id: OrderId.create(),
          gameId,
          turn,
          playerId: alice.id,
        },
        {
          ...createBuildStructureOrderDetailsStub({ planetId: second.id, buildingType: BuildingType.REFINERY }),
          id: OrderId.create(),
          gameId,
          turn,
          playerId: alice.id,
        },
        {
          ...createBuildStructureOrderDetailsStub({ planetId: third.id, buildingType: BuildingType.SHIPYARD }),
          id: OrderId.create(),
          gameId,
          turn,
          playerId: bob.id,
        },
      ],
    }
    // Act
    const delta = resolveTurn(state, createSeededRng())
    // Assert
    expect(delta.players).toStrictEqual(
      new Map([
        [alice.id, { id: alice.id, creditsDelta: CreditsDelta.create(-19) }],
        [bob.id, { id: bob.id, creditsDelta: CreditsDelta.create(-10) }],
      ]),
    )
    expect(alice.credits).toBe(100)
    expect(bob.credits).toBe(100)
  })

  it("TR-TC-0005 A Trade Center costs 5 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: Credits.create(100) })
    const state = createConstructionState({
      player,
      orderBuildingTypes: [BuildingType.TRADE_CENTER],
      existingBuildingTypes: [BuildingType.COMMAND_CENTER],
    })
    // Act
    const delta = resolveTurn(state, createSeededRng())
    // Assert
    expect(delta.players.get(player.id)?.creditsDelta).toBe(-5)
  })

  it("TR-SY-0006 A Shipyard costs 10 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: Credits.create(100) })
    const state = createConstructionState({
      player,
      orderBuildingTypes: [BuildingType.SHIPYARD],
      existingBuildingTypes: [BuildingType.COMMAND_CENTER],
    })
    // Act
    const delta = resolveTurn(state, createSeededRng())
    // Assert
    expect(delta.players.get(player.id)?.creditsDelta).toBe(-10)
  })

  it("TR-MINE-0007 A Mine costs 7 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: Credits.create(100) })
    const state = createConstructionState({
      player,
      orderBuildingTypes: [BuildingType.MINE],
      existingBuildingTypes: [BuildingType.COMMAND_CENTER],
    })
    // Act
    const delta = resolveTurn(state, createSeededRng())
    // Assert
    expect(delta.players.get(player.id)?.creditsDelta).toBe(-7)
  })

  it("TR-REF-0008 A Refinery costs 12 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: Credits.create(100) })
    const state = createConstructionState({
      player,
      orderBuildingTypes: [BuildingType.REFINERY],
      existingBuildingTypes: [BuildingType.COMMAND_CENTER],
    })
    // Act
    const delta = resolveTurn(state, createSeededRng())
    // Assert
    expect(delta.players.get(player.id)?.creditsDelta).toBe(-12)
  })
})

function createConstructionState({
  player,
  orderBuildingTypes,
  existingBuildingTypes,
}: {
  player: GameState["players"][number]
  orderBuildingTypes: BuildingType[]
  existingBuildingTypes: BuildingType[]
}): GameState {
  const planet = createPlanetStub({ ownerPlayerId: player.id, area: 7 })
  const gameId = GameId.create(1)
  const turn = TurnNumber.create(1)
  const state: GameState = {
    gameId,
    turn,
    players: [player],
    planets: [planet],
    buildings: existingBuildingTypes.map((type, index) => ({
      id: BuildingId.create(),
      planetId: planet.id,
      area: AreaNumber.create(index + 1),
      type,
    })),
    orders: orderBuildingTypes.map((buildingType, index) => ({
      ...createBuildStructureOrderDetailsStub({
        planetId: planet.id,
        area: AreaNumber.create(existingBuildingTypes.length + index + 1),
        buildingType,
      }),
      id: OrderId.create(),
      gameId,
      turn,
      playerId: player.id,
    })),
  }
  return state
}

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
