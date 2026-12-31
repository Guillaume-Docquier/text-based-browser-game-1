import { Assert, Result, type XY } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { createGameStateStub } from "#shared/domain/games/GameState.stub.ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import {
  createBuildShipDraftOrderStub,
  createBuildStructureDraftOrderStub,
  createTransferCargoDraftOrderStub,
  createClaimPlanetDraftOrderStub,
} from "#shared/domain/orders/DraftOrder.stub.ts"
import {
  createBuildShipOrderStub,
  createMoveShipOrderStub,
  createBuildStructureOrderStub,
  createTransferCargoOrderStub,
  createClaimPlanetOrderStub,
} from "#shared/domain/orders/Order.stub.ts"
import type { OrderOfType } from "#shared/domain/orders/Order.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { createResourceStub } from "#shared/domain/world/resources/Resource.stub.ts"
import { ResourceType } from "#shared/domain/world/resources/ResourceType.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { calculateBuildShipOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateBuildShipOrderCost.ts"
import { calculateBuildStructureOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"
import { finalizeClaimPlanetOrderSubmission } from "#shared/game-rules/orders/submission-finalizers/finalizeClaimPlanetOrderSubmission.ts"
import { finalizeTransferCargoOrderSubmission } from "#shared/game-rules/orders/submission-finalizers/finalizeTransferCargoOrderSubmission.ts"
import { PlanetRules } from "#shared/game-rules/planets/PlanetRules.ts"
import { ResourceTraits } from "#shared/game-rules/resources/ResourceTraits.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { resolveTurn } from "#shared/turn-resolution/resolveTurn.ts"

describe("resolveTurn", () => {
  it.each([
    { density: 3, deposit: 12, mines: 2, extracted: 6, depositUpdates: [6] },
    { density: 2, deposit: 9, mines: 1, extracted: 2, depositUpdates: [7] },
    { density: 4, deposit: 2, mines: 1, extracted: 2, depositUpdates: [0] },
    { density: 4, deposit: 0, mines: 1, extracted: 0, depositUpdates: [] },
    { density: 0, deposit: 0, mines: 1, extracted: 0, depositUpdates: [] },
    { density: 3, deposit: 9, mines: 0, extracted: 0, depositUpdates: [] },
  ])(
    "TR-MINE-0057 Each Mine on an owned planet at the start of the turn extracts metal equal to the planet's metal density, up to the remaining deposit. The planet's metal deposit decreases by the amount extracted. [$mines Mines, density $density, deposit $deposit]",
    ({ density, deposit, mines, extracted, depositUpdates }) => {
      // Arrange
      const player = createPlayerStub()
      const planet = createPlanetStub({ ownerPlayerId: player.id, metalDensity: density, metalDeposit: deposit, area: 3 })
      const state = createGameStateStub({
        players: [player],
        planets: [planet],
        buildings: Array.from({ length: mines }, (_, index) =>
          createBuildingStub({ planetId: planet.id, type: BuildingType.MINE, area: index + 1 }),
        ),
      })

      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng())

      // Assert
      expect(gameStateDelta.newResources).toHaveLength(extracted)
      expect(gameStateDelta.planets).toStrictEqual(
        new Map(depositUpdates.map((metalDeposit) => [planet.id, { id: planet.id, metalDeposit }])),
      )
      expect(planet.metalDeposit).toBe(deposit)
    },
  )

  it("TR-MINE-0058 A Mine built during turn N does not extract metal during turn N.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 7 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2, metalDensity: 3, metalDeposit: 12 })
    const center = createBuildingStub({ planetId: planet.id, type: BuildingType.COMMAND_CENTER, area: 1 })
    const state = createGameStateStub({
      turn: 5,
      players: [player],
      planets: [planet],
      buildings: [center],
      orders: [
        createBuildStructureOrderStub({
          turn: 5,
          playerId: player.id,
          planetId: planet.id,
          area: 2,
          buildingType: BuildingType.MINE,
          cost: 7,
        }),
      ],
    })

    // Act
    const { gameStateDelta } = resolveTurn(state, createSeededRng())

    // Assert
    expect(gameStateDelta.newResources).toStrictEqual([])
    expect(gameStateDelta.planets).toStrictEqual(new Map())
  })

  it.each([2, 6, 8, 10])(
    "TR-MINE-0059 When multiple Mines on a planet can extract more metal than the remaining deposit, their combined extraction equals the deposit at the start of the turn and the planet's metal deposit ends the turn at 0. [deposit %i]",
    (deposit) => {
      // Arrange
      const player = createPlayerStub()
      const planet = createPlanetStub({ ownerPlayerId: player.id, area: 3, metalDensity: 4, metalDeposit: deposit })
      const state = createGameStateStub({
        players: [player],
        planets: [planet],
        buildings: [1, 2, 3].map((area) => createBuildingStub({ planetId: planet.id, type: BuildingType.MINE, area })),
      })

      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng())

      // Assert
      expect(gameStateDelta.newResources).toHaveLength(deposit)
      expect(gameStateDelta.planets).toStrictEqual(new Map([[planet.id, { id: planet.id, metalDeposit: 0 }]]))
    },
  )

  it("TR-MINE-0060 Each unit of metal extracted adds one new metal resource to the inventory of the planet where it was extracted.", () => {
    // Arrange
    const player = createPlayerStub()
    const first = createPlanetStub({ ownerPlayerId: player.id, metalDensity: 2, metalDeposit: 9 })
    const second = createPlanetStub({ ownerPlayerId: player.id, metalDensity: 4, metalDeposit: 1 })
    const state = createGameStateStub({
      players: [player],
      planets: [first, second],
      buildings: [
        createBuildingStub({ planetId: first.id, area: 1, type: BuildingType.MINE }),
        createBuildingStub({ planetId: second.id, area: 1, type: BuildingType.MINE }),
      ],
    })

    // Act
    const { gameStateDelta } = resolveTurn(state, createSeededRng())

    // Assert
    expect(gameStateDelta.newResources).toMatchObject([
      { type: ResourceType.METAL, location: InventoryRef.planet({ planetId: first.id }) },
      { type: ResourceType.METAL, location: InventoryRef.planet({ planetId: first.id }) },
      { type: ResourceType.METAL, location: InventoryRef.planet({ planetId: second.id }) },
    ])
  })

  it("TR-MINE-0064 Mines on unowned planets do not extract metal.", () => {
    // Arrange
    const planet = createPlanetStub({ ownerPlayerId: null, metalDensity: 3, metalDeposit: 9 })
    const state = createGameStateStub({
      players: [createPlayerStub()],
      planets: [planet],
      buildings: [createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.MINE })],
    })

    // Act
    const { gameStateDelta } = resolveTurn(state, createSeededRng())

    // Assert
    expect(gameStateDelta.newResources).toStrictEqual([])
    expect(gameStateDelta.planets).toStrictEqual(new Map())
  })

  it("TR-RES-0061 A new resource id is unique for that game.", () => {
    // Arrange
    const player = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2, metalDensity: 2, metalDeposit: 10 })
    const other = createPlanetStub({ ownerPlayerId: player.id, metalDensity: 1, metalDeposit: 5 })
    const state = createGameStateStub({
      turn: 1,
      players: [player],
      planets: [planet, other],
      buildings: [
        createBuildingStub({ planetId: planet.id, type: BuildingType.MINE, area: 1 }),
        createBuildingStub({ planetId: planet.id, type: BuildingType.MINE, area: 2 }),
        createBuildingStub({ planetId: other.id, type: BuildingType.MINE, area: 1 }),
      ],
    })

    // Act
    const first = resolveTurn(state, createSeededRng()).gameStateDelta.newResources
    const second = resolveTurn(
      createGameStateStub({
        ...state,
        turn: 2,
        planets: [createPlanetStub({ ...planet, metalDeposit: 6 }), createPlanetStub({ ...other, metalDeposit: 4 })],
        inventory: first,
      }),
      createSeededRng(),
    ).gameStateDelta.newResources

    // Assert
    const ids = [...first, ...second].map((resource) => resource.id)
    expect(ids).toHaveLength(10)
    expect(ids).toStrictEqual([...new Set(ids)])
  })

  it("TR-RES-0062 A new resource id is deterministic.", () => {
    // Arrange
    const player = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: player.id, metalDensity: 3, metalDeposit: 8, area: 2 })
    const state = createGameStateStub({
      turn: 9,
      players: [player],
      planets: [planet],
      buildings: [1, 2].map((area) => createBuildingStub({ planetId: planet.id, type: BuildingType.MINE, area })),
    })

    // Act
    const first = resolveTurn(structuredClone(state), createSeededRng()).gameStateDelta.newResources
    const replay = resolveTurn(structuredClone(state), createSeededRng()).gameStateDelta.newResources

    // Assert
    expect(first).toHaveLength(6)
    expect(replay.map((resource) => resource.id)).toStrictEqual(first.map((resource) => resource.id))
  })

  it.each([
    { deposit: 11, remaining: 5 },
    { deposit: 4, remaining: 0 },
  ])(
    "TR-FOW-0063 A planet observed in the Fog of War Update for turn N+1 shows the metal deposit remaining after extraction during turn N. [deposit $deposit]",
    ({ deposit, remaining }) => {
      // Arrange
      const player = createPlayerStub()
      const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2, metalDensity: 3, metalDeposit: deposit })
      const state = createGameStateStub({
        turn: 7,
        players: [player],
        planets: [planet],
        buildings: [1, 2].map((area) => createBuildingStub({ planetId: planet.id, type: BuildingType.MINE, area })),
      })

      // Act
      const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

      // Assert
      expect(fogOfWarUpdates).toMatchObject([
        {
          playerId: player.id,
          planetObservations: [{ planetId: planet.id, observedTurn: 8, metalDeposit: remaining, metalDensity: 3 }],
        },
      ])
    },
  )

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
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([
        [alice.id, { id: alice.id, creditsDelta: CreditsDelta.create(15) }],
        [bob.id, { id: bob.id, creditsDelta: CreditsDelta.create(5) }],
      ]),
    )
  })

  it.each(Object.values(BuildingType))(
    "TR-BSTO-0002 A Build Structure order adds the building on the target planet hex. [%s]",
    (buildingType) => {
      // Arrange
      const player = createPlayerStub({ credits: 100 })
      const home = createPlanetStub({ ownerPlayerId: player.id, area: 6 })
      const colony = createPlanetStub({ ownerPlayerId: player.id, area: 3 })
      const draft = createBuildStructureDraftOrderStub({ playerId: player.id, planetId: home.id, area: 6, buildingType })
      const gameState = createGameStateStub({
        players: [player],
        planets: [home, colony],
        buildings: [
          createBuildingStub({ planetId: home.id, area: 1, type: BuildingType.COMMAND_CENTER }),
          createBuildingStub({ planetId: colony.id, area: 1, type: BuildingType.COMMAND_CENTER }),
        ],
        orders: [
          createBuildStructureOrderStub({ playerId: player.id, planetId: colony.id, area: 3, buildingType: BuildingType.MINE, cost: 7 }),
          createBuildStructureOrderStub({ ...draft, cost: calculateBuildStructureOrderCost(draft) }),
        ],
      })

      // Act
      const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

      // Assert
      expect(gameStateDelta.newBuildings).toMatchObject([
        { planetId: colony.id, area: 3, type: BuildingType.MINE },
        { planetId: home.id, area: 6, type: buildingType },
      ])
    },
  )

  it("TR-BSTO-0003 A Build Structure order deducts the credits cost from the submitting player's credits.", () => {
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
        createBuildStructureOrderStub({ playerId: bob.id, planetId: port.id, area: 2, buildingType: BuildingType.REFINERY, cost: 14 }),
        createBuildStructureOrderStub({ playerId: alice.id, planetId: home.id, area: 2, buildingType: BuildingType.MINE, cost: 6 }),
      ],
    })

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([
        [alice.id, { id: alice.id, creditsDelta: CreditsDelta.create(-6) }],
        [bob.id, { id: bob.id, creditsDelta: CreditsDelta.create(-14) }],
      ]),
    )
  })

  it("TR-BSTO-0004 A Build Structure order credits deduction adds to all other credit changes for that player during the same turn.", () => {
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
        createBuildStructureOrderStub({ playerId: player.id, planetId: home.id, area: 3, buildingType: BuildingType.MINE, cost: 7 }),
        createBuildStructureOrderStub({ playerId: player.id, planetId: colony.id, area: 2, buildingType: BuildingType.REFINERY, cost: 12 }),
      ],
    })

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(5 - 7 - 12) }]]),
    )
  })

  it("TR-BSTO-0005 A new building id is unique for that game.", () => {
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
        createBuildStructureOrderStub({
          playerId: player.id,
          planetId: planet.id,
          area: 2,
          buildingType: BuildingType.COMMAND_CENTER,
          cost: 9,
        }),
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
          cost: 7,
        }),
      ),
    )

    // Act
    const { gameStateDelta: firstTurnDelta } = resolveTurn(firstTurnState, createSeededRng())
    const secondTurnState = {
      ...firstTurnState,
      turn: secondTurnNumber,
      players: [createPlayerStub({ ...player, credits: 82 })],
      buildings: [...firstTurnState.buildings, ...firstTurnDelta.newBuildings],
      orders: secondTurnOrders,
    }
    const { gameStateDelta: secondTurnDelta } = resolveTurn(secondTurnState, createSeededRng())

    // Assert
    expect(firstTurnDelta.newBuildings).toHaveLength(2)
    expect(secondTurnDelta.newBuildings).toHaveLength(4)

    const ids = [...firstTurnState.buildings, ...firstTurnDelta.newBuildings, ...secondTurnDelta.newBuildings].map(({ id }) => id)
    expect(ids).toStrictEqual([...new Set(ids)])
  })

  it("TR-BSTO-0006 A new building id is deterministic.", () => {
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
        createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 3, buildingType: BuildingType.MINE, cost: 7 }),
        createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 4, buildingType: BuildingType.MINE, cost: 7 }),
      ],
    })

    // Act
    const { gameStateDelta } = resolveTurn(structuredClone(gameState), createSeededRng())
    const { gameStateDelta: replayDelta } = resolveTurn(structuredClone(gameState), createSeededRng())

    // Assert
    expect(gameStateDelta.newBuildings).toHaveLength(2)
    expect(replayDelta.newBuildings.map(({ id }) => id)).toStrictEqual(gameStateDelta.newBuildings.map(({ id }) => id))
  })

  it.each(Object.values(ShipType))("TR-BSHO-0028 A Build Ship order adds the ship stationed at the Shipyard's planet. [%s]", (shipType) => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const other = createPlayerStub()
    const home = createPlanetStub({ ownerPlayerId: player.id })
    const port = createPlanetStub({ ownerPlayerId: player.id, x: 12.5, y: -4 })
    const yard = createBuildingStub({ type: BuildingType.SHIPYARD, planetId: port.id, area: 1 })
    const gameState = createGameStateStub({
      players: [other, player],
      planets: [home, port],
      buildings: [createBuildingStub({ type: BuildingType.SHIPYARD, planetId: home.id, area: 1 }), yard],
      orders: [createBuildShipOrderStub({ playerId: player.id, shipyardId: yard.id, shipType, cost: ShipTraits[shipType].cost })],
    })

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.newShips).toMatchObject([
      {
        ownerPlayerId: player.id,
        type: shipType,
        x: 12.5,
        y: -4,
        navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: port.id }) }),
      },
    ])
  })

  it("TR-BSHO-0029 A Build Ship order deducts the credits cost from the submitting player's credits.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: 100 })
    const bob = createPlayerStub({ credits: 100 })
    const home = createPlanetStub({ ownerPlayerId: alice.id })
    const port = createPlanetStub({ ownerPlayerId: bob.id })
    const yard = createBuildingStub({ type: BuildingType.SHIPYARD, planetId: home.id, area: 1 })
    const otherYard = createBuildingStub({ type: BuildingType.SHIPYARD, planetId: port.id, area: 1 })
    const gameState = createGameStateStub({
      players: [alice, bob],
      planets: [home, port],
      buildings: [yard, otherYard],
      orders: [
        createBuildShipOrderStub({ playerId: bob.id, shipyardId: otherYard.id, shipType: ShipType.SCOUT, cost: 12 }),
        createBuildShipOrderStub({ playerId: alice.id, shipyardId: yard.id, shipType: ShipType.SCOUT, cost: 8 }),
      ],
    })

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([
        [alice.id, { id: alice.id, creditsDelta: CreditsDelta.create(-8) }],
        [bob.id, { id: bob.id, creditsDelta: CreditsDelta.create(-12) }],
      ]),
    )
  })

  it("TR-BSHO-0030 A Build Ship order credits deduction adds to all other credit changes for that player during the same turn.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 87 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 5 })
    const first = createBuildingStub({ type: BuildingType.SHIPYARD, planetId: planet.id, area: 1 })
    const second = createBuildingStub({ type: BuildingType.SHIPYARD, planetId: planet.id, area: 2 })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [
        first,
        second,
        createBuildingStub({ type: BuildingType.TRADE_CENTER, planetId: planet.id, area: 3 }),
        createBuildingStub({ type: BuildingType.COMMAND_CENTER, planetId: planet.id, area: 4 }),
      ],
      orders: [
        createBuildShipOrderStub({ playerId: player.id, shipyardId: first.id, shipType: ShipType.TRANSPORT, cost: 20 }),
        createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 5, buildingType: BuildingType.MINE, cost: 7 }),
        createBuildShipOrderStub({ playerId: player.id, shipyardId: second.id, shipType: ShipType.COLONY, cost: 50 }),
      ],
    })

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(5 - 20 - 7 - 50) }]]),
    )
  })

  it("TR-BSHO-0031 A new ship id is unique for that game.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const yards = [1, 2].map((area) => createBuildingStub({ type: BuildingType.SHIPYARD, planetId: planet.id, area }))
    const scout = createShipStub({
      ownerPlayerId: player.id,
      type: ShipType.SCOUT,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
    })
    const firstTurnState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: yards,
      ships: [scout],
      orders: yards.map(({ id }) => createBuildShipOrderStub({ playerId: player.id, shipyardId: id, shipType: ShipType.SCOUT, cost: 10 })),
    })

    // Act
    const { gameStateDelta: firstTurnDelta } = resolveTurn(firstTurnState, createSeededRng())
    const { gameStateDelta: secondTurnDelta } = resolveTurn(
      createGameStateStub({
        ...firstTurnState,
        turn: 2,
        players: [createPlayerStub({ ...player, credits: 80 })],
        ships: [scout, ...firstTurnDelta.newShips],
        orders: yards.map(({ id }) =>
          createBuildShipOrderStub({ turn: 2, playerId: player.id, shipyardId: id, shipType: ShipType.SCOUT, cost: 10 }),
        ),
      }),
      createSeededRng(),
    )

    // Assert
    expect(firstTurnDelta.newShips).toHaveLength(2)
    expect(secondTurnDelta.newShips).toHaveLength(2)

    const ids = [...firstTurnState.ships, ...firstTurnDelta.newShips, ...secondTurnDelta.newShips].map(({ id }) => id)
    expect(ids).toStrictEqual([...new Set(ids)])
  })

  it("TR-BSHO-0032 A new ship id is deterministic.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const yards = [1, 2].map((area) => createBuildingStub({ type: BuildingType.SHIPYARD, planetId: planet.id, area }))
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: yards,
      orders: yards.map(({ id }) => createBuildShipOrderStub({ playerId: player.id, shipyardId: id, shipType: ShipType.SCOUT, cost: 10 })),
    })

    // Act
    const { gameStateDelta: first } = resolveTurn(structuredClone(gameState), createSeededRng())
    const { gameStateDelta: replay } = resolveTurn(structuredClone(gameState), createSeededRng())

    // Assert
    expect(first.newShips).toHaveLength(2)
    expect(replay.newShips.map(({ id }) => id)).toStrictEqual(first.newShips.map(({ id }) => id))
  })

  it("TR-TS-0033 A Transport Ship costs 20 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id })
    const yard = createBuildingStub({ type: BuildingType.SHIPYARD, planetId: planet.id, area: 1 })
    const draft = createBuildShipDraftOrderStub({ playerId: player.id, shipyardId: yard.id, shipType: ShipType.TRANSPORT })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [yard],
      orders: [createBuildShipOrderStub({ ...draft, cost: calculateBuildShipOrderCost(draft) })],
    })

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-20) }]]),
    )
  })

  it("TR-SS-0034 A Scout Ship costs 10 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id })
    const yard = createBuildingStub({ type: BuildingType.SHIPYARD, planetId: planet.id, area: 1 })
    const draft = createBuildShipDraftOrderStub({ playerId: player.id, shipyardId: yard.id, shipType: ShipType.SCOUT })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [yard],
      orders: [createBuildShipOrderStub({ ...draft, cost: calculateBuildShipOrderCost(draft) })],
    })

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-10) }]]),
    )
  })

  it("TR-CS-0035 A Colony Ship costs 50 credits to build.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const planet = createPlanetStub({ ownerPlayerId: player.id })
    const yard = createBuildingStub({ type: BuildingType.SHIPYARD, planetId: planet.id, area: 1 })
    const draft = createBuildShipDraftOrderStub({ playerId: player.id, shipyardId: yard.id, shipType: ShipType.COLONY })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: [yard],
      orders: [createBuildShipOrderStub({ ...draft, cost: calculateBuildShipOrderCost(draft) })],
    })

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-50) }]]),
    )
  })

  it("TR-TC-0011 A Trade Center costs 5 credits to build.", () => {
    // Arrange
    const draft = createBuildStructureDraftOrderStub({ buildingType: BuildingType.TRADE_CENTER, area: 2 })
    const order = createBuildStructureOrderStub({ ...draft, cost: calculateBuildStructureOrderCost(draft) })
    const gameState = singleBuildState(order)
    const { playerId } = order

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-5) }]]),
    )
  })

  it("TR-SY-0010 A Shipyard costs 10 credits to build.", () => {
    // Arrange
    const draft = createBuildStructureDraftOrderStub({ buildingType: BuildingType.SHIPYARD, area: 2 })
    const order = createBuildStructureOrderStub({ ...draft, cost: calculateBuildStructureOrderCost(draft) })
    const gameState = singleBuildState(order)
    const { playerId } = order

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-10) }]]),
    )
  })

  it("TR-MINE-0008 A Mine costs 7 credits to build.", () => {
    // Arrange
    const draft = createBuildStructureDraftOrderStub({ buildingType: BuildingType.MINE, area: 2 })
    const order = createBuildStructureOrderStub({ ...draft, cost: calculateBuildStructureOrderCost(draft) })
    const gameState = singleBuildState(order)
    const { playerId } = order

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-7) }]]),
    )
  })

  it("TR-REF-0009 A Refinery costs 12 credits to build.", () => {
    // Arrange
    const draft = createBuildStructureDraftOrderStub({ buildingType: BuildingType.REFINERY, area: 2 })
    const order = createBuildStructureOrderStub({ ...draft, cost: calculateBuildStructureOrderCost(draft) })
    const gameState = singleBuildState(order)
    const { playerId } = order

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-12) }]]),
    )
  })

  it("TR-CC-0007 A Command Center costs 9 credits to build.", () => {
    // Arrange
    const draft = createBuildStructureDraftOrderStub({ buildingType: BuildingType.COMMAND_CENTER, area: 2 })
    const order = createBuildStructureOrderStub({ ...draft, cost: calculateBuildStructureOrderCost(draft) })
    const gameState = singleBuildState(order)
    const { playerId } = order

    // Act
    const { gameStateDelta } = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(gameStateDelta.players).toStrictEqual<typeof gameStateDelta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-9) }]]),
    )
  })

  it("TR-CPO-0036 A Claim Planet order costs zero credits.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: 0 })
    const planet = createPlanetStub({ ownerPlayerId: null, area: 6 })
    const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
    const first = createShipStub({ type: ShipType.COLONY, ownerPlayerId: alice.id, navigation })
    const draft = createClaimPlanetDraftOrderStub({ playerId: alice.id, shipId: first.id })
    const state = createGameStateStub({ players: [alice], planets: [planet], ships: [first] })

    // Act
    const finalized = finalizeClaimPlanetOrderSubmission(draft, { ship: first, planet, committedOrders: [] })
    const result = Result.map(finalized, {
      success: (order) => {
        const { gameStateDelta } = resolveTurn({ ...state, orders: [order] }, createSeededRng())
        return { cost: order.cost, players: gameStateDelta.players }
      },
    })

    // Assert
    expect(result).toStrictEqual(Result.Success({ cost: 0, players: new Map() }))
  })

  it.each([
    { seed: 0, winnerIndex: 0 },
    { seed: 1, winnerIndex: 1 },
    { seed: 2, winnerIndex: 2 },
  ] as const)(
    "TR-CPO-0037 When multiple ships attempt to claim the same planet on the same turn, a ship wins the contest at random. [seed $seed]",
    ({ seed, winnerIndex }) => {
      // Arrange
      const alice = createPlayerStub({ credits: 0 })
      const bob = createPlayerStub({ alias: "Bob" })
      const planet = createPlanetStub({ ownerPlayerId: null, area: 6 })
      const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
      const first = createShipStub({ type: ShipType.COLONY, ownerPlayerId: alice.id, navigation })
      const second = createShipStub({ type: ShipType.COLONY, ownerPlayerId: alice.id, navigation })
      const rival = createShipStub({ type: ShipType.COLONY, ownerPlayerId: bob.id, navigation })
      const ships = [first, second, rival] as const
      const winner = ships[winnerIndex]
      const orders = ships.map((ship) => createClaimPlanetOrderStub({ playerId: ship.ownerPlayerId, shipId: ship.id }))
      const state = createGameStateStub({ players: [alice, bob], planets: [planet], ships, orders })

      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng(seed))

      // Assert
      expect(gameStateDelta.removedShipIds).toStrictEqual([winner.id])
    },
  )

  it("TR-CPO-0038 When multiple ships attempt to claim the same planet on the same turn, a ship wins the contest deterministically.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: 0 })
    const bob = createPlayerStub({ alias: "Bob" })
    const planet = createPlanetStub({ ownerPlayerId: null, area: 6 })
    const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
    const first = createShipStub({ type: ShipType.COLONY, ownerPlayerId: alice.id, navigation })
    const rival = createShipStub({ type: ShipType.COLONY, ownerPlayerId: bob.id, navigation })
    const other = createPlanetStub({ ownerPlayerId: null })
    const atOther = NavigationState.stationed({ at: BodyRef.planet({ planetId: other.id }) })
    const aliceOther = createShipStub({ type: ShipType.COLONY, ownerPlayerId: alice.id, navigation: atOther })
    const bobOther = createShipStub({ type: ShipType.COLONY, ownerPlayerId: bob.id, navigation: atOther })
    const ships = [first, aliceOther, rival, bobOther]
    const state = createGameStateStub({
      players: [alice, bob],
      planets: [other, planet],
      ships,
      orders: ships.map((ship) => createClaimPlanetOrderStub({ playerId: ship.ownerPlayerId, shipId: ship.id })),
    })

    // Act
    const { gameStateDelta } = resolveTurn(structuredClone(state), createSeededRng(1))
    const { gameStateDelta: replay } = resolveTurn(structuredClone(state), createSeededRng(1))

    // Assert
    expect(gameStateDelta.removedShipIds).toHaveLength(2)
    expect(replay.removedShipIds).toStrictEqual(gameStateDelta.removedShipIds)
  })

  it.each([
    { scenario: "one ship", owners: ["alice"], winnerIndex: 0 },
    { scenario: "different players", owners: ["alice", "bob"], winnerIndex: 1 },
    { scenario: "same player", owners: ["alice", "alice"], winnerIndex: 1 },
  ] as const)(
    "TR-CPO-0039 When winning the contest, a Claim Planet order transfers ownership of the target planet to the player. [$scenario]",
    ({ owners, winnerIndex }) => {
      // Arrange
      const alice = createPlayerStub()
      const bob = createPlayerStub({ alias: "Bob" })
      const players = { alice, bob }
      const planet = createPlanetStub({ ownerPlayerId: null, area: 6 })
      const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
      const ships = owners.map((owner) => createShipStub({ type: ShipType.COLONY, ownerPlayerId: players[owner].id, navigation }))
      const winner = ships[winnerIndex]
      Assert.isDefined(winner)
      const orders = ships.map((ship) => createClaimPlanetOrderStub({ playerId: ship.ownerPlayerId, shipId: ship.id }))
      const state = createGameStateStub({ players: [alice, bob], planets: [createPlanetStub(), planet], ships, orders })

      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng(1))

      // Assert
      expect(gameStateDelta.planets).toStrictEqual(new Map([[planet.id, { id: planet.id, ownerPlayerId: winner.ownerPlayerId }]]))
    },
  )

  it.each([
    { scenario: "one ship", owners: ["alice"] },
    { scenario: "different players", owners: ["alice", "bob"] },
    { scenario: "same player", owners: ["alice", "alice"] },
  ] as const)(
    "TR-CPO-0040 When winning the contest, a Claim Planet order adds a Command Center on area 1 of the target planet. [$scenario]",
    ({ owners }) => {
      // Arrange
      const alice = createPlayerStub()
      const bob = createPlayerStub({ alias: "Bob" })
      const players = { alice, bob }
      const planet = createPlanetStub({ ownerPlayerId: null, area: 6 })
      const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
      const ships = owners.map((owner) => createShipStub({ type: ShipType.COLONY, ownerPlayerId: players[owner].id, navigation }))
      const orders = ships.map((ship) => createClaimPlanetOrderStub({ playerId: ship.ownerPlayerId, shipId: ship.id }))
      const state = createGameStateStub({ players: [alice, bob], planets: [createPlanetStub(), planet], ships, orders })

      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng(1))

      // Assert
      expect(gameStateDelta.newBuildings).toMatchObject([{ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER }])
    },
  )

  it.each([
    { scenario: "one ship", owners: ["alice"], winnerIndex: 0 },
    { scenario: "different players", owners: ["alice", "bob"], winnerIndex: 1 },
    { scenario: "same player", owners: ["alice", "alice"], winnerIndex: 1 },
  ] as const)(
    "TR-CPO-0041 When winning the contest, a Claim Planet order consumes the ship that claimed the planet. [$scenario]",
    ({ owners, winnerIndex }) => {
      // Arrange
      const alice = createPlayerStub()
      const bob = createPlayerStub({ alias: "Bob" })
      const players = { alice, bob }
      const planet = createPlanetStub({ ownerPlayerId: null, area: 6 })
      const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
      const ships = owners.map((owner) => createShipStub({ type: ShipType.COLONY, ownerPlayerId: players[owner].id, navigation }))
      const winner = ships[winnerIndex]
      Assert.isDefined(winner)
      const orders = ships.map((ship) => createClaimPlanetOrderStub({ playerId: ship.ownerPlayerId, shipId: ship.id }))
      const state = createGameStateStub({ players: [alice, bob], planets: [planet], ships, orders })

      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng(1))

      // Assert
      expect(gameStateDelta.removedShipIds).toStrictEqual([winner.id])
    },
  )

  it.each(["load", "unload", "redistribute"] as const)(
    "TR-TCO-0065 A Transfer Cargo order moves each selected resource from the source inventory to the destination inventory. [%s]",
    (direction) => {
      // Arrange
      const player = createPlayerStub()
      const planet = createPlanetStub({ ownerPlayerId: player.id })
      const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
      const first = createShipStub({ type: ShipType.TRANSPORT, ownerPlayerId: player.id, navigation })
      const second = createShipStub({ type: ShipType.TRANSPORT, ownerPlayerId: player.id, navigation })
      const warehouse = InventoryRef.planet({ planetId: planet.id })
      const firstHold = InventoryRef.ship({ shipId: first.id })
      const from = { load: warehouse, unload: firstHold, redistribute: firstHold }[direction]
      const secondHold = InventoryRef.ship({ shipId: second.id })
      const to = { load: secondHold, unload: warehouse, redistribute: secondHold }[direction]
      const left = createResourceStub({ location: from })
      const retained = createResourceStub({ location: from })
      const right = createResourceStub({ location: from })
      const order = createTransferCargoOrderStub({ playerId: player.id, from, to, resourceIds: [left.id, right.id] })
      const state = createGameStateStub({
        players: [player],
        ships: [first, second],
        planets: [planet],
        inventory: [left, retained, right],
        orders: [order],
      })
      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng())
      // Assert
      expect(gameStateDelta.resources).toStrictEqual(
        new Map([
          [left.id, { id: left.id, location: to }],
          [right.id, { id: right.id, location: to }],
        ]),
      )
      expect(gameStateDelta.newResources).toStrictEqual([])
    },
  )

  it("TR-TCO-0066 A Transfer Cargo order costs zero credits.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 0 })
    const planet = createPlanetStub({ ownerPlayerId: player.id })
    const ship = createShipStub({
      type: ShipType.TRANSPORT,
      ownerPlayerId: player.id,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
    })
    const from = InventoryRef.planet({ planetId: planet.id })
    const inventory = [createResourceStub({ location: from }), createResourceStub({ location: from })]
    const draft = createTransferCargoDraftOrderStub({
      playerId: player.id,
      from,
      to: InventoryRef.ship({ shipId: ship.id }),
      resourceIds: inventory.map((item) => item.id),
    })
    const state = createGameStateStub({ players: [player], planets: [planet], ships: [ship], inventory })
    // Act
    const submission = finalizeTransferCargoOrderSubmission(draft, { ...state, committedOrders: [] })
    const result = Result.map(submission, {
      success: (order) => ({
        cost: order.cost,
        players: resolveTurn({ ...state, orders: [order] }, createSeededRng()).gameStateDelta.players,
      }),
    })
    // Assert
    expect(result).toStrictEqual(Result.Success({ cost: 0, players: new Map() }))
  })

  it.each([
    { type: ShipType.SCOUT, count: 0, mass: 0.25 },
    { type: ShipType.SCOUT, count: 1, mass: 1.25 },
    { type: ShipType.TRANSPORT, count: 0, mass: 4 },
    { type: ShipType.TRANSPORT, count: 2, mass: 6 },
    { type: ShipType.TRANSPORT, count: 4, mass: 8 },
    { type: ShipType.COLONY, count: 0, mass: 4 },
  ])(
    "TR-SHIP-0067 A ship's total mass equals its empty mass plus the mass of its cargo. [$type with $count metal]",
    ({ type, count, mass }) => {
      // Arrange
      const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 0, y: 0 }, star: { x: 20, y: 0 } })
      const ship = createShipStub({ type, ownerPlayerId: playerId, navigation: NavigationState.stationed({ at: planetRef }) })
      const move = createMoveShipOrderStub({ shipId: ship.id, playerId, destination: starRef })
      const cargo = Array.from({ length: count }, () =>
        createResourceStub({ type: ResourceType.METAL, location: InventoryRef.ship({ shipId: ship.id }) }),
      )
      // Act
      const total = ShipRules.totalMass(ship, cargo)
      const { gameStateDelta } = resolveTurn({ ...world, ships: [ship], inventory: cargo, orders: [move] }, createSeededRng())
      // Assert
      expect(total).toBe(mass)
      expect(gameStateDelta.ships.get(ship.id)?.x).toBeCloseTo(0.5 * Math.sqrt(ShipTraits[type].thrust / mass), 12)
    },
  )

  it("TR-RES-0068 Each unit of metal has a mass of 1.", () => {
    // Arrange
    const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 0, y: 0 }, star: { x: 20, y: 0 } })
    const ship = createShipStub({
      type: ShipType.TRANSPORT,
      ownerPlayerId: playerId,
      navigation: NavigationState.stationed({ at: planetRef }),
    })
    const metal = createResourceStub({ type: ResourceType.METAL, location: InventoryRef.ship({ shipId: ship.id }) })
    const move = createMoveShipOrderStub({ shipId: ship.id, playerId, destination: starRef })
    // Act
    const { gameStateDelta } = resolveTurn({ ...world, ships: [ship], inventory: [metal], orders: [move] }, createSeededRng())
    // Assert
    expect(ResourceTraits[metal.type].mass).toBe(1)
    expect(gameStateDelta.ships.get(ship.id)?.x).toBeCloseTo(0.5 * Math.sqrt(64 / (4 + 1)), 12)
  })

  it("TR-CPO-0069 When winning the contest, a Claim Planet order moves all cargo from the claiming ship to the claimed planet's inventory before consuming the ship.", () => {
    // Arrange
    const player = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: null })
    const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
    const loser = createShipStub({ type: ShipType.COLONY, ownerPlayerId: player.id, navigation })
    const winner = createShipStub({ type: ShipType.COLONY, ownerPlayerId: player.id, navigation })
    const location = InventoryRef.ship({ shipId: winner.id })
    const first = createResourceStub({ location })
    const second = createResourceStub({ location })
    const retained = createResourceStub({ location: InventoryRef.ship({ shipId: loser.id }) })
    const ships = [loser, winner]
    const orders = ships.map((ship) => createClaimPlanetOrderStub({ playerId: player.id, shipId: ship.id }))
    const state = createGameStateStub({ players: [player], planets: [planet], ships, inventory: [first, retained, second], orders })
    const warehouse = InventoryRef.planet({ planetId: planet.id })
    // Act
    const { gameStateDelta } = resolveTurn(state, createSeededRng(1))
    // Assert
    expect(gameStateDelta.removedShipIds).toStrictEqual([winner.id])
    expect(gameStateDelta.resources).toStrictEqual(
      new Map([
        [first.id, { id: first.id, location: warehouse }],
        [second.id, { id: second.id, location: warehouse }],
      ]),
    )
  })

  it.each(["moves first", "transfers first"] as const)(
    "TR-MSHO-0012 A Move Ship order sets the ship's departure speed to 0.5 × √(thrust / total mass) LY per turn using the ship's cargo after all transfers for that turn. [%s]",
    (sequence) => {
      // Arrange
      const player = createPlayerStub()
      const planet = createPlanetStub({ x: 0, y: 0, ownerPlayerId: player.id })
      const star = createStarStub({ x: 20, y: 0 })
      const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
      const transport = createShipStub({ type: ShipType.TRANSPORT, ownerPlayerId: player.id, navigation, x: 0, y: 0 })
      const scout = createShipStub({ type: ShipType.SCOUT, ownerPlayerId: player.id, navigation, x: 0, y: 0 })
      const from = InventoryRef.ship({ shipId: transport.id })
      const loaded = createResourceStub({ location: from })
      const unloaded = createResourceStub({ location: from })
      const transfers = [
        createTransferCargoOrderStub({ from, to: InventoryRef.ship({ shipId: scout.id }), playerId: player.id, resourceIds: [loaded.id] }),
        createTransferCargoOrderStub({
          from,
          to: InventoryRef.planet({ planetId: planet.id }),
          playerId: player.id,
          resourceIds: [unloaded.id],
        }),
      ]
      const colony = createShipStub({ type: ShipType.COLONY, ownerPlayerId: player.id, navigation })
      const laden = createShipStub({ type: ShipType.TRANSPORT, ownerPlayerId: player.id, navigation })
      const retained = createResourceStub({ location: InventoryRef.ship({ shipId: laden.id }) })
      const ships = [transport, scout, colony, laden]
      const moves = ships.map((ship) =>
        createMoveShipOrderStub({ shipId: ship.id, playerId: player.id, destination: BodyRef.star({ starId: star.id }) }),
      )
      const orders = { "moves first": [...moves, ...transfers], "transfers first": [...transfers, ...moves] }[sequence]
      const state = createGameStateStub({
        players: [player],
        planets: [planet],
        stars: [star],
        ships,
        inventory: [loaded, unloaded, retained],
        orders,
      })
      const scoutSpeed = 0.5 * Math.sqrt(16 / 1.25)
      const transportSpeed = 0.5 * Math.sqrt(64 / 4)
      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng())
      // Assert
      expect(gameStateDelta.ships.get(scout.id)).toMatchObject({ x: expect.closeTo(scoutSpeed, 12), navigation: { turnsRequired: 12 } })
      expect(gameStateDelta.ships.get(laden.id)?.x).toBeCloseTo(0.5 * Math.sqrt(64 / 5), 12)
      expect(gameStateDelta.ships.get(colony.id)?.x).toBeCloseTo(0.5 * Math.sqrt(64 / 4), 12)
      expect(gameStateDelta.ships.get(transport.id)).toMatchObject({ x: transportSpeed, navigation: { turnsRequired: 10 } })
    },
  )

  it.each([
    { x: 10.00001, y: 10 },
    { x: 10.3123456789, y: 10.5 },
    { x: 12, y: 10 },
  ])(
    "TR-MSHO-0014 If the distance to the destination is less than or equal to the ship's speed, the ship ends the departure turn stationed at the destination with x and y equal to the destination's exact coordinates. [from (10, 10) to ($x, $y) at 2 LY/turn]",
    (target) => {
      // Arrange
      const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 10, y: 10 }, star: target })
      const ship = createShipStub({
        type: ShipType.TRANSPORT,
        ownerPlayerId: playerId,
        x: 10,
        y: 10,
        navigation: NavigationState.stationed({ at: planetRef }),
      })
      const order = createMoveShipOrderStub({ playerId, shipId: ship.id, destination: starRef })
      // Act
      const { gameStateDelta } = resolveTurn({ ...world, ships: [ship], orders: [order] }, createSeededRng())
      // Assert
      expect(gameStateDelta.ships).toStrictEqual<typeof gameStateDelta.ships>(
        new Map([[ship.id, { id: ship.id, ...target, navigation: NavigationState.stationed({ at: starRef }) }]]),
      )
    },
  )

  it.each([
    { from: "planet", to: "star", planet: { x: 10, y: 10 }, star: { x: 12.00001, y: 10 }, x: 12, y: 10 },
    { from: "planet", to: "star", planet: { x: 10, y: 10 }, star: { x: 16, y: 2 }, x: 11.2, y: 8.4 },
    { from: "star", to: "planet", planet: { x: 4, y: 18 }, star: { x: 10, y: 10 }, x: 8.8, y: 11.6 },
  ] as const)(
    "TR-MSHO-0015 If the distance to the destination exceeds the ship's speed, the ship moves at full speed in a straight line toward it on departure and enters transit from its original station to the ordered destination. [$from to $to, planet ($planet.x, $planet.y), star ($star.x, $star.y) at 2 LY/turn]",
    ({ from, to, planet: planetPosition, star: starPosition, x, y }) => {
      // Arrange
      const player = createPlayerStub({ credits: 100 })
      const planet = createPlanetStub(planetPosition)
      const star = createStarStub(starPosition)
      const bodies = { planet: BodyRef.planet({ planetId: planet.id }), star: BodyRef.star({ starId: star.id }) }
      const ship = createShipStub({
        type: ShipType.TRANSPORT,
        ownerPlayerId: player.id,
        x: 10,
        y: 10,
        navigation: NavigationState.stationed({ at: bodies[from] }),
      })
      const order = createMoveShipOrderStub({ playerId: player.id, shipId: ship.id, destination: bodies[to] })
      const state = createGameStateStub({
        players: [player],
        planets: [createPlanetStub({ x: 1, y: 3 }), planet],
        stars: [createStarStub({ x: 5, y: 7 }), star],
        ships: [ship],
        orders: [order],
      })
      // Act
      const { gameStateDelta } = resolveTurn(state, createSeededRng())
      // Assert
      expect(gameStateDelta.ships.get(ship.id)).toMatchObject({
        id: ship.id,
        x: expect.closeTo(x, 12),
        y: expect.closeTo(y, 12),
        navigation: { type: NavigationStateType.IN_TRANSIT, origin: bodies[from], destination: bodies[to] },
      })
    },
  )

  it.each([
    { distance: 1, cost: 7 },
    { distance: 10, cost: 17 },
  ])(
    "TR-MSHO-0016 A Move Ship order deducts the credits cost from the submitting player's credits. [$distance LY, $cost credits]",
    ({ distance, cost }) => {
      // Arrange
      const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 10, y: 10 }, star: { x: 10 + distance, y: 10 } })
      const ship = createShipStub({
        type: ShipType.TRANSPORT,
        ownerPlayerId: playerId,
        x: 10,
        y: 10,
        navigation: NavigationState.stationed({ at: planetRef }),
      })
      const order = createMoveShipOrderStub({ playerId, shipId: ship.id, destination: starRef, cost })
      const other = createPlayerStub()
      // Act
      const { gameStateDelta } = resolveTurn(
        { ...world, players: [other, ...world.players], ships: [ship], orders: [order] },
        createSeededRng(),
      )
      // Assert
      expect(gameStateDelta.players).toStrictEqual(new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-cost) }]]))
    },
  )

  it("TR-MSHO-0017 A Move Ship order credits deduction adds to all other credit changes for that player during the same turn.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const playerId = player.id
    const planet = createPlanetStub({ ownerPlayerId: playerId, area: 3, x: 10, y: 10 })
    const planetId = planet.id
    const star = createStarStub({ x: 16, y: 18 })
    const planetRef = BodyRef.planet({ planetId })
    const starRef = BodyRef.star({ starId: star.id })
    const ship = createShipStub({
      type: ShipType.TRANSPORT,
      ownerPlayerId: playerId,
      x: 10,
      y: 10,
      navigation: NavigationState.stationed({ at: planetRef }),
    })
    const move = createMoveShipOrderStub({ playerId, shipId: ship.id, destination: starRef, cost: 17 })
    const build = createBuildStructureOrderStub({ planetId, playerId, area: 2, cost: 7, buildingType: BuildingType.MINE })
    const state = createGameStateStub({
      players: [player],
      planets: [planet],
      stars: [star],
      ships: [ship],
      buildings: [
        createBuildingStub({ planetId, area: 1, type: BuildingType.TRADE_CENTER }),
        createBuildingStub({ planetId, area: 3, type: BuildingType.COMMAND_CENTER }),
      ],
      orders: [build, move],
    })
    // Act
    const { gameStateDelta } = resolveTurn(state, createSeededRng())
    // Assert
    expect(gameStateDelta.players).toStrictEqual(new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(5 - 7 - 17) }]]))
  })

  it("TR-SHIP-0019 A ship stationed at the start of the turn without a Move Ship or Claim Planet order remains stationed at the same body.", () => {
    // Arrange
    const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 10, y: 10 }, star: { x: 20, y: 10 } })
    const departing = createShipStub({
      type: ShipType.TRANSPORT,
      ownerPlayerId: playerId,
      x: 10,
      y: 10,
      navigation: NavigationState.stationed({ at: planetRef }),
    })
    const order = createMoveShipOrderStub({ playerId, shipId: departing.id, destination: starRef })
    const idleTransport = createShipStub({
      type: ShipType.TRANSPORT,
      ownerPlayerId: playerId,
      x: 10,
      y: 10,
      navigation: NavigationState.stationed({ at: planetRef }),
    })
    const target = createPlanetStub({ x: 3, y: 7, ownerPlayerId: null })
    const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: target.id }) })
    const idleColony = createShipStub({ type: ShipType.COLONY, ownerPlayerId: playerId, x: 3, y: 7, navigation })
    const claiming = createShipStub({ type: ShipType.COLONY, ownerPlayerId: playerId, x: 3, y: 7, navigation })
    const claim = createClaimPlanetOrderStub({ playerId, shipId: claiming.id })
    const state = {
      ...world,
      planets: [...world.planets, target],
      ships: [idleTransport, departing, idleColony, claiming],
      orders: [order, claim],
    }

    // Act
    const { gameStateDelta } = resolveTurn(state, createSeededRng())
    const transportAfter = { ...idleTransport, ...gameStateDelta.ships.get(idleTransport.id) }
    const colonyAfter = { ...idleColony, ...gameStateDelta.ships.get(idleColony.id) }

    // Assert
    expect(transportAfter).toMatchObject({ id: idleTransport.id, x: 10, y: 10, navigation: NavigationState.stationed({ at: planetRef }) })
    expect(colonyAfter).toMatchObject({
      id: idleColony.id,
      x: 3,
      y: 7,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: target.id }) }),
    })
    expect(gameStateDelta.removedShipIds).not.toContain(idleTransport.id)
    expect(gameStateDelta.removedShipIds).not.toContain(idleColony.id)
  })

  it("TR-SHIP-0021 A ship in transit retains its departure speed until it reaches its destination.", () => {
    // Arrange
    const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 10, y: 10 }, star: { x: 21, y: 10 } })
    const scout = createShipStub({
      type: ShipType.SCOUT,
      ownerPlayerId: playerId,
      x: 10,
      y: 10,
      navigation: NavigationState.stationed({ at: planetRef }),
    })
    const order = createMoveShipOrderStub({ playerId, shipId: scout.id, destination: starRef })
    const transport = createShipStub({
      type: ShipType.TRANSPORT,
      ownerPlayerId: playerId,
      x: 12,
      y: 10,
      navigation: NavigationState.inTransit({
        origin: planetRef,
        destination: starRef,
        turnsTraveled: 1,
        turnsRequired: 6,
      }),
    })
    const loaded = createShipStub({
      type: ShipType.TRANSPORT,
      ownerPlayerId: playerId,
      x: 10,
      y: 10,
      navigation: NavigationState.stationed({ at: planetRef }),
    })
    const cargo = Array.from({ length: 4 }, () => createResourceStub({ location: InventoryRef.ship({ shipId: loaded.id }) }))
    const loadedOrder = createMoveShipOrderStub({ playerId, shipId: loaded.id, destination: starRef })
    const loadedSpeed = 0.5 * Math.sqrt(64 / (4 + 4))
    const state = { ...world, ships: [scout, transport, loaded], inventory: cargo, orders: [order, loadedOrder] }
    // Act
    const { gameStateDelta: first } = resolveTurn(state, createSeededRng())
    const secondTurn = nextTravelTurnWithoutOrders(state, first)
    const { gameStateDelta: second } = resolveTurn(secondTurn, createSeededRng())
    const { gameStateDelta: third } = resolveTurn(nextTravelTurnWithoutOrders(secondTurn, second), createSeededRng())
    // Assert
    expect(first.ships.get(scout.id), "Turn 1, scout departs at 4 LY/turn").toMatchObject({ x: 14, y: 10 })
    expect(second.ships.get(scout.id), "Turn 2, scout travels another 4 LY").toMatchObject({ x: 18, y: 10 })
    expect(third.ships.get(scout.id), "Turn 3, scout travels the final 3 LY").toMatchObject({ x: 21, y: 10 })
    expect(first.ships.get(transport.id), "Turn 1, transport at 2 LY/turn").toMatchObject({ x: 14, y: 10 })
    expect(second.ships.get(transport.id), "Turn 2, transport at 2 LY/turn").toMatchObject({ x: 16, y: 10 })
    expect(third.ships.get(transport.id), "Turn 3, transport at 2 LY/turn").toMatchObject({ x: 18, y: 10 })
    expect(first.ships.get(loaded.id)?.x).toBeCloseTo(10 + loadedSpeed, 12)
    expect(second.ships.get(loaded.id)?.x).toBeCloseTo(10 + 2 * loadedSpeed, 12)
    expect(third.ships.get(loaded.id)?.x).toBeCloseTo(10 + 3 * loadedSpeed, 12)
  })

  it.each([
    { target: { x: 10.3123456789, y: 12.5 }, turns: 2 },
    { target: { x: 14, y: 10 }, turns: 2 },
    { target: { x: 13, y: 6 }, turns: 3 },
    { target: { x: 17.2, y: 19.6 }, turns: 6 },
  ])(
    "TR-SHIP-0023 If a ship starts the turn in transit and the remaining distance is less than or equal to its speed, it ends the turn stationed at the destination with x and y equal to the destination's exact coordinates. [to ($target.x, $target.y) in $turns turns at 2 LY/turn]",
    ({ target, turns }) => {
      // Arrange
      const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 10, y: 10 }, star: target })
      const ship = createShipStub({
        type: ShipType.TRANSPORT,
        ownerPlayerId: playerId,
        x: 10,
        y: 10,
        navigation: NavigationState.stationed({ at: planetRef }),
      })
      const order = createMoveShipOrderStub({ playerId, shipId: ship.id, destination: starRef })
      let current: GameState = { ...world, ships: [ship], orders: [order] }
      // Act
      let gameStateDelta = resolveTurn(current, createSeededRng()).gameStateDelta
      for (let turn = 2; turn <= turns; turn++) {
        current = nextTravelTurnWithoutOrders(current, gameStateDelta)
        gameStateDelta = resolveTurn(current, createSeededRng()).gameStateDelta
      }
      // Assert
      expect(gameStateDelta.ships).toStrictEqual<typeof gameStateDelta.ships>(
        new Map([[ship.id, { id: ship.id, ...target, navigation: NavigationState.stationed({ at: starRef }) }]]),
      )
    },
  )

  it.each([
    { start: { x: 12, y: 10 }, target: { x: 14.00001, y: 10 }, turnsRequired: 3, x: 14, y: 10 },
    { start: { x: 8.8, y: 11.6 }, target: { x: 4, y: 18 }, turnsRequired: 5, x: 7.6, y: 13.2 },
    { start: { x: 11.2, y: 8.4 }, target: { x: 13, y: 6 }, turnsRequired: 3, x: 12.4, y: 6.8 },
  ])(
    "TR-SHIP-0024 If a ship starts the turn in transit and the remaining distance exceeds its speed, it moves at full speed in a straight line toward the destination and stays in transit with the same origin and destination. [from ($start.x, $start.y) to ($target.x, $target.y) at 2 LY/turn]",
    ({ start, target, turnsRequired, x, y }) => {
      // Arrange
      const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 10, y: 10 }, star: target })
      const trip = { origin: planetRef, destination: starRef, turnsRequired }
      const ship = createShipStub({
        type: ShipType.TRANSPORT,
        ownerPlayerId: playerId,
        ...start,
        navigation: NavigationState.inTransit({ ...trip, turnsTraveled: 1 }),
      })
      // Act
      const { gameStateDelta } = resolveTurn({ ...world, ships: [ship], orders: [] }, createSeededRng())
      // Assert
      expect(gameStateDelta.ships.get(ship.id)).toMatchObject({
        id: ship.id,
        x: expect.closeTo(x, 12),
        y: expect.closeTo(y, 12),
        navigation: { type: NavigationStateType.IN_TRANSIT, origin: planetRef, destination: starRef },
      })
    },
  )

  it.each([
    { phase: "continuing", startX: 12, turnsTraveled: 1 },
    { phase: "arrival", startX: 18, turnsTraveled: 4 },
  ] as const)(
    "TR-SHIP-0025 A ship in transit at the start of the turn incurs no additional travel cost. [$phase]",
    ({ startX, turnsTraveled }) => {
      // Arrange
      const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 10, y: 10 }, star: { x: 20, y: 10 } })
      const trip = { origin: planetRef, destination: starRef, turnsRequired: 5 }
      const ship = createShipStub({
        type: ShipType.TRANSPORT,
        ownerPlayerId: playerId,
        x: startX,
        y: 10,
        navigation: NavigationState.inTransit({ ...trip, turnsTraveled }),
      })
      // Act
      const { gameStateDelta } = resolveTurn({ ...world, ships: [ship], orders: [] }, createSeededRng())
      // Assert
      expect(gameStateDelta.players).toStrictEqual(new Map())
    },
  )

  it("TR-FOW-0042 Resolving turn N returns a Fog of War Update for every player for turn N+1, even when no orders were submitted.", () => {
    // Arrange
    const alice = createPlayerStub()
    const bob = createPlayerStub()
    const carol = createPlayerStub()
    const home = createPlanetStub({ ownerPlayerId: alice.id, x: 12 })
    const star = createStarStub()
    const ship = createShipStub({ ownerPlayerId: bob.id, navigation: NavigationState.stationed({ at: BodyRef.star({ starId: star.id }) }) })
    const state = createGameStateStub({ turn: 13, players: [alice, bob, carol], planets: [home], stars: [star], ships: [ship], orders: [] })

    // Act
    const { gameStateDelta, fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(gameStateDelta.nextTurn).toBe(14)
    expect(fogOfWarUpdates).toMatchObject([{ playerId: alice.id }, { playerId: bob.id }, { playerId: carol.id }])
    for (const update of fogOfWarUpdates) {
      for (const observation of [...update.planetObservations, ...update.starObservations]) {
        expect(observation).toMatchObject({ observedTurn: 14 })
      }
    }
  })

  it("TR-FOW-0043 Each planet owned after resolving turn N gives its owner vision of all stars, planets and ships within scan range of its center for turn N+1.", () => {
    // Arrange
    const alice = createPlayerStub()
    const bob = createPlayerStub({ credits: 100 })
    const home = createPlanetStub({ name: "Home", ownerPlayerId: alice.id, x: -10 })
    const colony = createPlanetStub({ name: "Colony", ownerPlayerId: alice.id, x: 10 })
    const range = PlanetRules.scanRange(alice.id, home)
    const neighbor = createPlanetStub({ name: "Neighbor", x: home.x, y: range })
    const outside = createPlanetStub({ name: "Outside", x: colony.x, y: range + 0.001 })
    const nearStar = createStarStub({ x: colony.x, y: -range })
    const distantStar = createStarStub({ x: home.x, y: -range - 0.001 })
    const arrival = createShipStub({
      ownerPlayerId: bob.id,
      type: ShipType.TRANSPORT,
      x: outside.x,
      y: outside.y,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: outside.id }) }),
    })
    const departure = createShipStub({
      ownerPlayerId: bob.id,
      type: ShipType.SCOUT,
      x: colony.x,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: colony.id }) }),
    })
    const state = createGameStateStub({
      players: [alice, bob],
      planets: [home, colony, neighbor, outside],
      stars: [nearStar, distantStar],
      ships: [arrival, departure],
      orders: [
        createMoveShipOrderStub({ playerId: bob.id, shipId: arrival.id, destination: BodyRef.planet({ planetId: colony.id }) }),
        createMoveShipOrderStub({ playerId: bob.id, shipId: departure.id, destination: BodyRef.planet({ planetId: outside.id }) }),
      ],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(fogOfWarUpdates.find((update) => update.playerId === alice.id)).toMatchObject({
      starObservations: [{ starId: nearStar.id, visibleAtObservation: true }],
      planetObservations: [
        { planetId: home.id, visibleAtObservation: true },
        { planetId: colony.id, visibleAtObservation: true },
        { planetId: neighbor.id, visibleAtObservation: true },
      ],
      visibleShipIds: [arrival.id],
    })
  })

  it("TR-FOW-0044 Each ship owned after resolving turn N gives its owner vision of all stars, planets and ships within scan range of its resulting position for turn N+1.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: 100 })
    const bob = createPlayerStub()
    const origin = createStarStub({ x: 10, y: 5 })
    const scout = createShipStub({
      ownerPlayerId: alice.id,
      type: ShipType.SCOUT,
      x: origin.x,
      y: origin.y,
      navigation: NavigationState.stationed({ at: BodyRef.star({ starId: origin.id }) }),
    })
    const range = ShipRules.scanRange(alice.id, scout)
    const endX = origin.x + ShipRules.shipSpeed(scout, [])
    const target = createStarStub({ x: endX + range, y: origin.y })
    const near = createPlanetStub({ x: endX, y: origin.y + range })
    const distant = createPlanetStub({ x: endX, y: origin.y + range + 0.001 })
    const atOrigin = createShipStub({ ownerPlayerId: bob.id, x: origin.x, y: origin.y, navigation: scout.navigation })
    const atTarget = createShipStub({
      ownerPlayerId: bob.id,
      x: target.x,
      y: target.y,
      navigation: NavigationState.stationed({ at: BodyRef.star({ starId: target.id }) }),
    })
    const state = createGameStateStub({
      players: [alice, bob],
      stars: [origin, target],
      planets: [near, distant],
      ships: [atOrigin, scout, atTarget],
      orders: [createMoveShipOrderStub({ playerId: alice.id, shipId: scout.id, destination: BodyRef.star({ starId: target.id }) })],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    const aliceUpdate = fogOfWarUpdates.find((update) => update.playerId === alice.id)
    expect(aliceUpdate?.starObservations.filter((star) => star.visibleAtObservation)).toMatchObject([{ starId: target.id }])
    expect(aliceUpdate).toMatchObject({
      planetObservations: [{ planetId: near.id, visibleAtObservation: true }],
      visibleShipIds: [scout.id, atTarget.id],
    })
    expect(fogOfWarUpdates.find((update) => update.playerId === bob.id)).toMatchObject({
      starObservations: [
        { starId: origin.id, visibleAtObservation: true },
        { starId: target.id, visibleAtObservation: true },
      ],
      planetObservations: [],
      visibleShipIds: [atOrigin.id, atTarget.id],
    })
  })

  it.each([
    { phase: "departure", position: { x: 0, y: 0 }, target: { x: 0, y: 11 }, alongRoute: { x: 2.25, y: 2 }, start: "stationed" },
    { phase: "continued transit", position: { x: 0, y: 4 }, target: { x: 0, y: 11 }, alongRoute: { x: 2.25, y: 6 }, start: "afterOneTurn" },
    { phase: "arrival", position: { x: 0, y: 8 }, target: { x: 0, y: 11 }, alongRoute: { x: 2.25, y: 9.5 }, start: "afterTwoTurns" },
    { phase: "one-turn trip", position: { x: 0, y: 0 }, target: { x: 3, y: 0 }, alongRoute: { x: 1.5, y: 2.25 }, start: "stationed" },
  ] as const)(
    "TR-FOW-0045 A ship contributes a survey to its owner's Fog of War Update for turn N+1 if and only if it exists at both the start and end of turn N and moved during that turn. [$phase]",
    ({ position, target, alongRoute, start }) => {
      // Arrange
      const player = createPlayerStub({ credits: 100 })
      const from = createStarStub({ name: "Origin" })
      const to = createStarStub({ name: "Destination", ...target })
      const origin = BodyRef.star({ starId: from.id })
      const destination = BodyRef.star({ starId: to.id })
      const trip = { origin, destination, turnsRequired: 3 }
      const scout = createShipStub({
        ownerPlayerId: player.id,
        type: ShipType.SCOUT,
        ...position,
        navigation: {
          stationed: NavigationState.stationed({ at: origin }),
          afterOneTurn: NavigationState.inTransit({ ...trip, turnsTraveled: 1 }),
          afterTwoTurns: NavigationState.inTransit({ ...trip, turnsTraveled: 2 }),
        }[start],
      })
      const orders = {
        stationed: [createMoveShipOrderStub({ playerId: player.id, shipId: scout.id, destination })],
        afterOneTurn: [],
        afterTwoTurns: [],
      }[start]

      // INTENT: Only the traveled segment reaches this star. Both endpoints are outside scan range in all four phases.
      const surveyed = createStarStub({ name: "Along the route", ...alongRoute })
      const station = createStarStub({ name: "Idle ship station", x: -20, y: 0 })
      const betweenShips = createStarStub({ name: "Between stationary and moving ships", x: -10, y: 0 })
      const idle = createShipStub({
        ownerPlayerId: player.id,
        x: station.x,
        y: station.y,
        navigation: NavigationState.stationed({ at: BodyRef.star({ starId: station.id }) }),
      })
      const state = createGameStateStub({
        players: [player],
        stars: [from, to, surveyed, station, betweenShips],
        ships: [scout, idle],
        orders,
      })

      // Act
      const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

      // Assert
      const observations = fogOfWarUpdates.find((update) => update.playerId === player.id)?.starObservations
      expect(observations).toContainEqual(expect.objectContaining({ starId: surveyed.id, visibleAtObservation: false, observedTurn: 2 }))
      expect(observations).not.toContainEqual(expect.objectContaining({ starId: betweenShips.id }))
    },
  )

  it("TR-FOW-0046 A planet claimed during turn N becomes a scan source for its owner in the Fog of War Update for turn N+1.", () => {
    // Arrange
    const player = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: null, x: 0, y: 0 })
    const ship = createShipStub({
      ownerPlayerId: player.id,
      type: ShipType.COLONY,
      x: planet.x,
      y: planet.y,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
    })
    const range = PlanetRules.scanRange(player.id, { ...planet, ownerPlayerId: player.id })
    const target = createStarStub({ x: planet.x + range, y: planet.y })
    const state = createGameStateStub({
      players: [player],
      planets: [planet],
      stars: [target],
      ships: [ship],
      orders: [createClaimPlanetOrderStub({ playerId: player.id, shipId: ship.id })],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(fogOfWarUpdates).toMatchObject([
      {
        playerId: player.id,
        starObservations: [{ starId: target.id, visibleAtObservation: true }],
      },
    ])
  })

  it("TR-FOW-0047 A ship built during turn N becomes a scan source for its owner in the Fog of War Update for turn N+1.", () => {
    // Arrange
    const player = createPlayerStub({ credits: 100 })
    const port = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
    const yard = createBuildingStub({ planetId: port.id, area: 2, type: BuildingType.SHIPYARD })
    const shipType = ShipType.SCOUT
    const shipRange = ShipRules.scanRange(player.id, { ownerPlayerId: player.id, type: shipType })
    // INTENT: The shipyard planet's larger scan covers the new ship's entire range, so only their combined coverage is observable.
    const range = Math.max(shipRange, PlanetRules.scanRange(player.id, port))
    const atShipRange = createStarStub({ name: "At ship range", y: shipRange })
    const atLimit = createStarStub({ name: "At combined range", x: range })
    const outside = createStarStub({ name: "Beyond combined range", x: range + 0.001 })
    const state = createGameStateStub({
      players: [player],
      planets: [port],
      buildings: [createBuildingStub({ planetId: port.id, area: 1, type: BuildingType.COMMAND_CENTER }), yard],
      stars: [atShipRange, atLimit, outside],
      orders: [createBuildShipOrderStub({ playerId: player.id, shipyardId: yard.id, shipType, cost: ShipTraits[shipType].cost })],
    })

    // Act
    const { gameStateDelta, fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(gameStateDelta.newShips).toMatchObject([{ type: shipType, ownerPlayerId: player.id, x: port.x, y: port.y }])
    const [newShip] = gameStateDelta.newShips
    Assert.isDefined(newShip)
    expect(fogOfWarUpdates).toMatchObject([
      {
        playerId: player.id,
        visibleShipIds: [newShip.id],
        starObservations: [
          { starId: atShipRange.id, name: atShipRange.name, visibleAtObservation: true },
          { starId: atLimit.id, name: atLimit.name, visibleAtObservation: true },
        ],
      },
    ])
  })

  it("TR-FOW-0048 A ship built during turn N is visible in the Fog of War Update for turn N+1 to each player whose scan coverage includes its position.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: 100 })
    const bob = createPlayerStub()
    const carol = createPlayerStub()
    const port = createPlanetStub({ ownerPlayerId: alice.id })
    const yard = createBuildingStub({ planetId: port.id, area: 1, type: BuildingType.SHIPYARD })
    const neighbor = createPlanetStub({ ownerPlayerId: bob.id, x: 1 })
    const state = createGameStateStub({
      players: [alice, bob, carol],
      planets: [port, neighbor],
      buildings: [yard],
      orders: [createBuildShipOrderStub({ playerId: alice.id, shipyardId: yard.id, shipType: ShipType.SCOUT, cost: 10 })],
    })

    // Act
    const { gameStateDelta, fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    const [ship] = gameStateDelta.newShips
    Assert.isDefined(ship)
    expect(fogOfWarUpdates).toMatchObject([
      { playerId: alice.id, visibleShipIds: [ship.id] },
      { playerId: bob.id, visibleShipIds: [ship.id] },
      { playerId: carol.id, visibleShipIds: [] },
    ])
  })

  it("TR-FOW-0049 A ship consumed by a successful claim during turn N provides no scan coverage for turn N+1.", () => {
    // Arrange
    const player = createPlayerStub()
    const planet = createPlanetStub()
    const ship = createShipStub({
      ownerPlayerId: player.id,
      type: ShipType.COLONY,
      x: planet.x,
      y: planet.y,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
    })
    // INTENT: The claimed planet's larger scan covers the consumed ship's entire former range. Its removal is observable through the ship IDs.
    const range = PlanetRules.scanRange(player.id, { ...planet, ownerPlayerId: player.id })
    const atLimit = createStarStub({ name: "At planet range", x: range })
    const outside = createStarStub({ name: "Beyond planet range", x: range + 0.001 })
    const state = createGameStateStub({
      players: [player],
      planets: [planet],
      stars: [atLimit, outside],
      ships: [ship],
      orders: [createClaimPlanetOrderStub({ playerId: player.id, shipId: ship.id })],
    })

    // Act
    const { gameStateDelta, fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(gameStateDelta.removedShipIds).toStrictEqual([ship.id])
    expect(fogOfWarUpdates).toMatchObject([
      {
        playerId: player.id,
        visibleShipIds: [],
        planetObservations: [{ planetId: planet.id, ownerPlayerId: player.id, visibleAtObservation: true }],
        starObservations: [{ starId: atLimit.id, name: atLimit.name, visibleAtObservation: true }],
      },
    ])
  })

  it("TR-FOW-0050 A ship consumed by a successful claim during turn N is absent from every player's visible ship IDs for turn N+1.", () => {
    // Arrange
    const alice = createPlayerStub()
    const bob = createPlayerStub()
    const planet = createPlanetStub()
    const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
    const claimant = createShipStub({ ownerPlayerId: alice.id, type: ShipType.COLONY, navigation })
    const witness = createShipStub({ ownerPlayerId: bob.id, navigation })
    const state = createGameStateStub({
      players: [alice, bob],
      planets: [planet],
      ships: [claimant, witness],
      orders: [createClaimPlanetOrderStub({ playerId: alice.id, shipId: claimant.id })],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(fogOfWarUpdates).toMatchObject([
      { playerId: alice.id, visibleShipIds: expect.not.arrayContaining([claimant.id]) },
      { playerId: bob.id, visibleShipIds: expect.not.arrayContaining([claimant.id]) },
    ])
  })

  it("TR-FOW-0055 A building built during turn N is visible in the Fog of War Update for turn N+1 to each player whose scan coverage includes its planet's position.", () => {
    // Arrange
    const builder = createPlayerStub({ credits: 100 })
    const observer = createPlayerStub()
    const spectator = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: builder.id, x: 0, y: 0, area: 2 })
    const center = createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })
    const atPlanet = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
    const transport = createShipStub({ ownerPlayerId: observer.id, type: ShipType.TRANSPORT, x: 0, y: 0, navigation: atPlanet })
    const state = createGameStateStub({
      players: [builder, observer, spectator],
      planets: [planet],
      buildings: [center],
      ships: [transport],
      orders: [
        createBuildStructureOrderStub({ playerId: builder.id, planetId: planet.id, area: 2, buildingType: BuildingType.MINE, cost: 7 }),
      ],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    const withMine = {
      planetId: planet.id,
      observedTurn: 2,
      buildings: expect.arrayContaining([expect.objectContaining({ planetId: planet.id, area: 2, type: BuildingType.MINE })]),
    }
    expect(fogOfWarUpdates).toMatchObject([
      { playerId: builder.id, planetObservations: [{ ...withMine, visibleAtObservation: true }] },
      { playerId: observer.id, planetObservations: [{ ...withMine, visibleAtObservation: true }] },
      { playerId: spectator.id, planetObservations: [] },
    ])
  })

  it("TR-FOW-0056 A planet claimed during turn N is visible in the Fog of War Update for turn N+1 to each player whose scan coverage includes its position.", () => {
    // Arrange
    const claimant = createPlayerStub()
    const observer = createPlayerStub()
    const spectator = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: null, x: 0, y: 0 })
    const colonyShip = createShipStub({
      ownerPlayerId: claimant.id,
      type: ShipType.COLONY,
      x: planet.x,
      y: planet.y,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
    })
    const origin = createStarStub({ x: -1, y: 0 })
    const atOrigin = NavigationState.stationed({ at: BodyRef.star({ starId: origin.id }) })
    const transport = createShipStub({
      ownerPlayerId: observer.id,
      type: ShipType.TRANSPORT,
      x: origin.x,
      y: origin.y,
      navigation: atOrigin,
    })
    const state = createGameStateStub({
      players: [claimant, observer, spectator],
      planets: [planet],
      stars: [origin],
      ships: [colonyShip, transport],
      orders: [createClaimPlanetOrderStub({ playerId: claimant.id, shipId: colonyShip.id })],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    const claimedPlanet = {
      planetId: planet.id,
      ownerPlayerId: claimant.id,
      observedTurn: 2,
    }
    expect(fogOfWarUpdates).toMatchObject([
      { playerId: claimant.id, planetObservations: [{ ...claimedPlanet, visibleAtObservation: true }] },
      { playerId: observer.id, planetObservations: [{ ...claimedPlanet, visibleAtObservation: true }] },
      { playerId: spectator.id, planetObservations: [] },
    ])
  })

  it("TR-PLNT-0051 An owned planet has a scan range of 3 LY.", () => {
    // Arrange
    const player = createPlayerStub()
    const home = createPlanetStub({ ownerPlayerId: player.id, x: 0, y: 0 })
    const star = createStarStub({ name: "At 3 LY", x: 3, y: 0 })
    const planet = createPlanetStub({ name: "At 3 LY", x: 3, y: 0 })
    const state = createGameStateStub({
      players: [player],
      stars: [star, createStarStub({ name: "Beyond range", x: 3.001, y: 0 })],
      planets: [home, planet, createPlanetStub({ name: "Beyond range", x: 3.001, y: 0 })],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(fogOfWarUpdates).toMatchObject([
      {
        playerId: player.id,
        starObservations: [{ starId: star.id, visibleAtObservation: true }],
        planetObservations: [
          { planetId: home.id, visibleAtObservation: true },
          { planetId: planet.id, visibleAtObservation: true },
        ],
      },
    ])
  })

  it("TR-CS-0052 A Colony Ship has a scan range of 1.5 LY.", () => {
    // Arrange
    const player = createPlayerStub()
    const station = createPlanetStub({ ownerPlayerId: null, x: 0, y: 0 })
    const ship = createShipStub({
      type: ShipType.COLONY,
      ownerPlayerId: player.id,
      x: station.x,
      y: station.y,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: station.id }) }),
    })
    const star = createStarStub({ name: "At 1.5 LY", x: 1.5, y: 0 })
    const planet = createPlanetStub({ name: "At 1.5 LY", x: 1.5, y: 0 })
    const state = createGameStateStub({
      players: [player],
      ships: [ship],
      stars: [star, createStarStub({ name: "Beyond range", x: 1.501, y: 0 })],
      planets: [station, planet, createPlanetStub({ name: "Beyond range", x: 1.501, y: 0 })],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(fogOfWarUpdates).toMatchObject([
      {
        playerId: player.id,
        starObservations: [{ starId: star.id, visibleAtObservation: true }],
        planetObservations: [
          { planetId: station.id, visibleAtObservation: true },
          { planetId: planet.id, visibleAtObservation: true },
        ],
      },
    ])
  })

  it("TR-SS-0053 A Scout Ship has a scan range of 2.5 LY.", () => {
    // Arrange
    const player = createPlayerStub()
    const station = createPlanetStub({ ownerPlayerId: null, x: 0, y: 0 })
    const ship = createShipStub({
      type: ShipType.SCOUT,
      ownerPlayerId: player.id,
      x: station.x,
      y: station.y,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: station.id }) }),
    })
    const star = createStarStub({ name: "At 2.5 LY", x: 2.5, y: 0 })
    const planet = createPlanetStub({ name: "At 2.5 LY", x: 2.5, y: 0 })
    const state = createGameStateStub({
      players: [player],
      ships: [ship],
      stars: [star, createStarStub({ name: "Beyond range", x: 2.501, y: 0 })],
      planets: [station, planet, createPlanetStub({ name: "Beyond range", x: 2.501, y: 0 })],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(fogOfWarUpdates).toMatchObject([
      {
        playerId: player.id,
        starObservations: [{ starId: star.id, visibleAtObservation: true }],
        planetObservations: [
          { planetId: station.id, visibleAtObservation: true },
          { planetId: planet.id, visibleAtObservation: true },
        ],
      },
    ])
  })

  it("TR-TS-0054 A Transport Ship has a scan range of 1.5 LY.", () => {
    // Arrange
    const player = createPlayerStub()
    const station = createPlanetStub({ ownerPlayerId: null, x: 0, y: 0 })
    const ship = createShipStub({
      type: ShipType.TRANSPORT,
      ownerPlayerId: player.id,
      x: station.x,
      y: station.y,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: station.id }) }),
    })
    const star = createStarStub({ name: "At 1.5 LY", x: 1.5, y: 0 })
    const planet = createPlanetStub({ name: "At 1.5 LY", x: 1.5, y: 0 })
    const state = createGameStateStub({
      players: [player],
      ships: [ship],
      stars: [star, createStarStub({ name: "Beyond range", x: 1.501, y: 0 })],
      planets: [station, planet, createPlanetStub({ name: "Beyond range", x: 1.501, y: 0 })],
    })

    // Act
    const { fogOfWarUpdates } = resolveTurn(state, createSeededRng())

    // Assert
    expect(fogOfWarUpdates).toMatchObject([
      {
        playerId: player.id,
        starObservations: [{ starId: star.id, visibleAtObservation: true }],
        planetObservations: [
          { planetId: station.id, visibleAtObservation: true },
          { planetId: planet.id, visibleAtObservation: true },
        ],
      },
    ])
  })
})

function singleBuildState(order: OrderOfType<typeof OrderType.BUILD_STRUCTURE>): GameState {
  const player = createPlayerStub({ id: order.playerId, credits: 100 })
  const planet = createPlanetStub({ id: order.planetId, ownerPlayerId: player.id, area: 2 })
  return createGameStateStub({
    players: [player],
    planets: [planet],
    buildings: [createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })],
    orders: [order],
  })
}

function planetWithTradeCenters(ownerPlayerId: PlayerId | null, count: number): { planet: Planet; buildings: Building[] } {
  const planet = createPlanetStub({ ownerPlayerId, area: 6 })
  const buildingTypes = [BuildingType.COMMAND_CENTER, ...Array.from({ length: count }, () => BuildingType.TRADE_CENTER)]
  const buildings = buildingTypes.map((type, index) => createBuildingStub({ planetId: planet.id, area: index + 1, type }))
  return { planet, buildings }
}

function nextTravelTurnWithoutOrders(state: GameState, gameStateDelta: GameStateDelta): GameState {
  return {
    ...state,
    turn: gameStateDelta.nextTurn,
    orders: [],
    ships: state.ships.map((ship) => ({ ...ship, ...gameStateDelta.ships.get(ship.id) })),
  }
}

function createTravelWorld({ planet, star }: { planet: XY; star: XY }): {
  world: GameState
  playerId: PlayerId
  planetRef: BodyRef
  starRef: BodyRef
} {
  const player = createPlayerStub({ credits: 100 })
  const origin = createPlanetStub({ ...planet, ownerPlayerId: player.id })
  const destination = createStarStub(star)
  return {
    world: createGameStateStub({ players: [player], planets: [origin], stars: [destination] }),
    playerId: player.id,
    planetRef: BodyRef.planet({ planetId: origin.id }),
    starRef: BodyRef.star({ starId: destination.id }),
  }
}
