import { describe, expect, it } from "vitest"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createBuildStructureOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import { createGameStateStub } from "#shared/turn-resolution/GameState.stub.ts"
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
    const gameState = createGameStateStub({
      players: [alice, bob, carol, dave],
      planets: planets.map(({ planet }) => planet),
      buildings: planets.flatMap(({ buildings }) => buildings),
    })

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

  it.each(Object.values(BuildingType))("TR-BSO-0002 A build order adds the building on the target planet hex. [%s]", (buildingType) => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const home = createPlanetStub({ ownerPlayerId: player.id, area: 6 })
    const colony = createPlanetStub({ ownerPlayerId: player.id, area: 3 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [home, colony],
      buildings: [
        createBuildingStub({ planetId: home.id, area: 1, type: BuildingType.COMMAND_CENTER }),
        createBuildingStub({ planetId: colony.id, area: 1, type: BuildingType.COMMAND_CENTER }),
      ],
      orders: [
        createBuildStructureOrderStub({ playerId: player.id, planetId: colony.id, area: 3, buildingType: BuildingType.MINE }),
        createBuildStructureOrderStub({ playerId: player.id, planetId: home.id, area: 6, buildingType }),
      ],
    })

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.newBuildings).toMatchObject([
      { planetId: colony.id, area: 3, type: BuildingType.MINE },
      { planetId: home.id, area: 6, type: buildingType },
    ])
  })

  it("TR-BSO-0003 A build order subtracts the credits cost from the submitting player's credits.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: 7 })
    const bob = createPlayerStub({ credits: 100 })
    const home = createPlanetStub({ ownerPlayerId: alice.id, area: 2 })
    const port = createPlanetStub({ ownerPlayerId: bob.id, area: 2 })
    const gameState = createGameStateStub({
      players: [alice, bob],
      planets: [home, port],
      buildings: [
        createBuildingStub({ planetId: home.id, area: 1, type: BuildingType.COMMAND_CENTER }),
        createBuildingStub({ planetId: port.id, area: 1, type: BuildingType.COMMAND_CENTER }),
      ],
      orders: [
        createBuildStructureOrderStub({ playerId: bob.id, planetId: port.id, area: 2, buildingType: BuildingType.REFINERY }),
        createBuildStructureOrderStub({ playerId: alice.id, planetId: home.id, area: 2, buildingType: BuildingType.MINE }),
      ],
    })

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([
        [alice.id, { id: alice.id, creditsDelta: CreditsDelta.create(-7) }],
        [bob.id, { id: bob.id, creditsDelta: CreditsDelta.create(-12) }],
      ]),
    )
  })

  it("TR-BSO-0004 A build order does not override other credit changes.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 19 })
    const home = createPlanetStub({ ownerPlayerId: player.id, area: 3 })
    const colony = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [home, colony],
      buildings: [
        createBuildingStub({ planetId: home.id, area: 1, type: BuildingType.COMMAND_CENTER }),
        createBuildingStub({ planetId: home.id, area: 2, type: BuildingType.TRADE_CENTER }),
        createBuildingStub({ planetId: colony.id, area: 1, type: BuildingType.COMMAND_CENTER }),
      ],
      orders: [
        createBuildStructureOrderStub({ playerId: player.id, planetId: home.id, area: 3, buildingType: BuildingType.MINE }),
        createBuildStructureOrderStub({ playerId: player.id, planetId: colony.id, area: 2, buildingType: BuildingType.REFINERY }),
      ],
    })

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(5 - 7 - 12) }]]),
    )
  })

  it("TR-BSO-0005 A new building id is unique for that game.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const home = createPlanetStub({ ownerPlayerId: player.id, area: 4 })
    const colony = createPlanetStub({ ownerPlayerId: player.id, area: 4 })
    const planets = [home, colony]
    const firstTurnState = createGameStateStub({
      players: [player],
      planets,
      buildings: planets.map((planet) => createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })),
      orders: planets.map((planet) =>
        createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 2, buildingType: BuildingType.COMMAND_CENTER }),
      ),
    })

    const secondTurnNumber = TurnNumber.create(2)
    const secondTurnOrders = planets.flatMap((planet) =>
      [3, 4].map((area) =>
        createBuildStructureOrderStub({
          turn: secondTurnNumber,
          playerId: player.id,
          planetId: planet.id,
          area,
          buildingType: BuildingType.MINE,
        }),
      ),
    )

    // Act
    const firstTurnDelta = resolveTurn(firstTurnState, createSeededRng())
    const secondTurnState = {
      ...firstTurnState,
      turn: secondTurnNumber,
      players: [createPlayerStub({ ...player, credits: 82 })],
      buildings: [...firstTurnState.buildings, ...firstTurnDelta.newBuildings],
      orders: secondTurnOrders,
    }
    const secondTurnDelta = resolveTurn(secondTurnState, createSeededRng())

    // Assert
    expect(firstTurnDelta.newBuildings).toHaveLength(2)
    expect(secondTurnDelta.newBuildings).toHaveLength(4)

    const ids = [...firstTurnState.buildings, ...firstTurnDelta.newBuildings, ...secondTurnDelta.newBuildings].map(({ id }) => id)
    expect(ids).toStrictEqual([...new Set(ids)])
  })

  it("TR-BSO-0006 A new building id is deterministic.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 4 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [
        createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER }),
        createBuildingStub({ planetId: planet.id, area: 2, type: BuildingType.COMMAND_CENTER }),
      ],
      orders: [
        createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 3, buildingType: BuildingType.MINE }),
        createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 4, buildingType: BuildingType.MINE }),
      ],
    })

    // Act
    const delta = resolveTurn(structuredClone(gameState), createSeededRng())
    const replayDelta = resolveTurn(structuredClone(gameState), createSeededRng())

    // Assert
    expect(delta.newBuildings).toHaveLength(2)
    expect(delta.newBuildings).toStrictEqual(replayDelta.newBuildings)
  })

  it("TR-TC-0011 A Trade Center costs 5 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })],
      orders: [
        createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 2, buildingType: BuildingType.TRADE_CENTER }),
      ],
    })

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-5) }]]),
    )
  })

  it("TR-SY-0010 A Shipyard costs 10 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })],
      orders: [createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 2, buildingType: BuildingType.SHIPYARD })],
    })

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-10) }]]),
    )
  })

  it("TR-MINE-0008 A Mine costs 7 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })],
      orders: [createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 2, buildingType: BuildingType.MINE })],
    })

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-7) }]]),
    )
  })

  it("TR-REF-0009 A Refinery costs 12 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })],
      orders: [createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 2, buildingType: BuildingType.REFINERY })],
    })

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-12) }]]),
    )
  })

  it("TR-CC-0007 A Command Center costs 9 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })],
      orders: [
        createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 2, buildingType: BuildingType.COMMAND_CENTER }),
      ],
    })

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-9) }]]),
    )
  })
})

function planetWithTradeCenters(ownerPlayerId: PlayerId | null, count: number): { planet: Planet; buildings: Building[] } {
  const planet = createPlanetStub({ ownerPlayerId, area: 6 })
  const buildingTypes = [BuildingType.COMMAND_CENTER, ...Array.from({ length: count }, () => BuildingType.TRADE_CENTER)]
  const buildings = buildingTypes.map((type, index) => createBuildingStub({ planetId: planet.id, area: index + 1, type }))
  return { planet, buildings }
}
