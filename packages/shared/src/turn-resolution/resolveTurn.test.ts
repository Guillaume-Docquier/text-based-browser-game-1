import { Assert, Result, type XY } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import {
  createBuildShipDraftOrderStub,
  createBuildStructureDraftOrderStub,
  createClaimPlanetDraftOrderStub,
} from "#shared/domain/orders/DraftOrder.stub.ts"
import {
  createBuildShipOrderStub,
  createMoveShipOrderStub,
  createBuildStructureOrderStub,
  createClaimPlanetOrderStub,
} from "#shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { calculateBuildShipOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateBuildShipOrderCost.ts"
import { calculateBuildStructureOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"
import { finalizeClaimPlanetOrder } from "#shared/game-rules/orders/finalizers/finalizeClaimPlanetOrder.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { createGameStateStub } from "#shared/turn-resolution/GameState.stub.ts"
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
      const delta = resolveTurn(gameState, createSeededRng())

      // Assert
      expect(delta.newBuildings).toMatchObject([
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
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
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
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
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
    const delta = resolveTurn(structuredClone(gameState), createSeededRng())
    const replayDelta = resolveTurn(structuredClone(gameState), createSeededRng())

    // Assert
    expect(delta.newBuildings).toHaveLength(2)
    expect(delta.newBuildings).toStrictEqual(replayDelta.newBuildings)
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
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.newShips).toStrictEqual([
      {
        id: expect.any(String),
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
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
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
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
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
    const firstTurn = createGameStateStub({
      players: [player],
      planets: [planet],
      buildings: yards,
      ships: [scout],
      orders: yards.map(({ id }) => createBuildShipOrderStub({ playerId: player.id, shipyardId: id, shipType: ShipType.SCOUT, cost: 10 })),
    })

    // Act
    const first = resolveTurn(firstTurn, createSeededRng())
    const second = resolveTurn(
      createGameStateStub({
        ...firstTurn,
        turn: 2,
        players: [createPlayerStub({ ...player, credits: 80 })],
        ships: [scout, ...first.newShips],
        orders: yards.map(({ id }) =>
          createBuildShipOrderStub({ turn: 2, playerId: player.id, shipyardId: id, shipType: ShipType.SCOUT, cost: 10 }),
        ),
      }),
      createSeededRng(),
    )

    // Assert
    expect(first.newShips).toHaveLength(2)
    expect(second.newShips).toHaveLength(2)
    const ids = [scout, ...first.newShips, ...second.newShips].map(({ id }) => id)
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
    const first = resolveTurn(structuredClone(gameState), createSeededRng())
    const replay = resolveTurn(structuredClone(gameState), createSeededRng())

    // Assert
    expect(first.newShips).toHaveLength(2)
    expect(first.newShips).toStrictEqual(replay.newShips)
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
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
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
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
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
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[player.id, { id: player.id, creditsDelta: CreditsDelta.create(-50) }]]),
    )
  })

  it("TR-TC-0011 A Trade Center costs 5 credits to build.", () => {
    // Arrange
    const { playerId, gameState } = singleBuildStateAtCurrentPrice(BuildingType.TRADE_CENTER)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-5) }]]),
    )
  })

  it("TR-SY-0010 A Shipyard costs 10 credits to build.", () => {
    // Arrange
    const { playerId, gameState } = singleBuildStateAtCurrentPrice(BuildingType.SHIPYARD)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-10) }]]),
    )
  })

  it("TR-MINE-0008 A Mine costs 7 credits to build.", () => {
    // Arrange
    const { playerId, gameState } = singleBuildStateAtCurrentPrice(BuildingType.MINE)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-7) }]]),
    )
  })

  it("TR-REF-0009 A Refinery costs 12 credits to build.", () => {
    // Arrange
    const { playerId, gameState } = singleBuildStateAtCurrentPrice(BuildingType.REFINERY)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
      new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-12) }]]),
    )
  })

  it("TR-CC-0007 A Command Center costs 9 credits to build.", () => {
    // Arrange
    const { playerId, gameState } = singleBuildStateAtCurrentPrice(BuildingType.COMMAND_CENTER)

    // Act
    const delta = resolveTurn(gameState, createSeededRng())

    // Assert
    expect(delta.players).toStrictEqual<typeof delta.players>(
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
    const rng = createSeededRng()
    const initialRngState = rng.getState()

    // Act
    const finalized = finalizeClaimPlanetOrder(draft, { ship: first, planet, committedOrders: [] })
    const result = Result.map(finalized, {
      success: (order) => {
        const delta = resolveTurn({ ...state, orders: [order] }, rng)
        return { cost: order.cost, players: delta.players, removedShipIds: delta.removedShipIds }
      },
    })

    // Assert
    expect(result).toStrictEqual(Result.Success({ cost: 0, players: new Map(), removedShipIds: [first.id] }))
    expect(rng.getState()).toStrictEqual(initialRngState)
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
      const rng = createSeededRng(seed)
      const afterOneDraw = createSeededRng(seed)
      afterOneDraw.float()

      // Act
      const delta = resolveTurn(state, rng)

      // Assert
      expect(rng.getState()).toStrictEqual(afterOneDraw.getState())
      expect(delta).toStrictEqual({
        gameId: state.gameId,
        turn: state.turn,
        players: new Map(),
        ships: new Map(),
        newShips: [],
        planets: new Map([[planet.id, { id: planet.id, ownerPlayerId: winner.ownerPlayerId }]]),
        removedShipIds: [winner.id],
        newBuildings: [{ id: expect.any(String), planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER }],
      })
    },
  )

  it("TR-CPO-0038 When multiple ships attempt to claim the same planet on the same turn, a ship wins the contest deterministically.", () => {
    // Arrange
    const alice = createPlayerStub({ credits: 0 })
    const bob = createPlayerStub({ alias: "Bob" })
    const planet = createPlanetStub({ id: "00000000-0000-4000-8000-000000000002", ownerPlayerId: null, area: 6 })
    const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
    const first = createShipStub({ type: ShipType.COLONY, ownerPlayerId: alice.id, navigation })
    const rival = createShipStub({ type: ShipType.COLONY, ownerPlayerId: bob.id, navigation })
    const other = createPlanetStub({ id: "00000000-0000-4000-8000-000000000001", ownerPlayerId: null })
    const uncontested = createPlanetStub({ id: "00000000-0000-4000-8000-000000000003", ownerPlayerId: null })
    const atOther = NavigationState.stationed({ at: BodyRef.planet({ planetId: other.id }) })
    const aliceOther = createShipStub({ type: ShipType.COLONY, ownerPlayerId: alice.id, navigation: atOther })
    const bobOther = createShipStub({ type: ShipType.COLONY, ownerPlayerId: bob.id, navigation: atOther })
    const sole = createShipStub({
      type: ShipType.COLONY,
      ownerPlayerId: bob.id,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: uncontested.id }) }),
    })
    const ships = [first, sole, aliceOther, rival, bobOther]
    const state = createGameStateStub({
      players: [alice, bob],
      planets: [other, planet, uncontested],
      ships,
      orders: ships.map((ship) => createClaimPlanetOrderStub({ playerId: ship.ownerPlayerId, shipId: ship.id })),
    })

    // Act
    const delta = resolveTurn(structuredClone(state), createSeededRng(1))
    const replay = resolveTurn(structuredClone(state), createSeededRng(1))

    // Assert
    expect(delta.removedShipIds).toStrictEqual([rival.id, sole.id, aliceOther.id])
    expect(delta.planets).toStrictEqual(
      new Map([
        [planet.id, { id: planet.id, ownerPlayerId: bob.id }],
        [uncontested.id, { id: uncontested.id, ownerPlayerId: bob.id }],
        [other.id, { id: other.id, ownerPlayerId: alice.id }],
      ]),
    )
    expect(replay).toStrictEqual(delta)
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
      const delta = resolveTurn(state, createSeededRng(1))

      // Assert
      expect(delta.planets).toStrictEqual(new Map([[planet.id, { id: planet.id, ownerPlayerId: winner.ownerPlayerId }]]))
      expect(delta.removedShipIds).toStrictEqual([winner.id])
    },
  )

  it.each([
    { scenario: "one ship", owners: ["alice"], winnerIndex: 0 },
    { scenario: "different players", owners: ["alice", "bob"], winnerIndex: 1 },
    { scenario: "same player", owners: ["alice", "alice"], winnerIndex: 1 },
  ] as const)(
    "TR-CPO-0040 When winning the contest, a Claim Planet order adds a Command Center on area 1 of the target planet. [$scenario]",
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
      const winningOrders = orders.filter((order) => order.shipId === winner.id)

      // Act
      const delta = resolveTurn(state, createSeededRng(1))
      const winnerAlone = resolveTurn({ ...state, orders: winningOrders }, createSeededRng(1))

      // Assert
      expect(delta.newBuildings).toStrictEqual([
        { id: expect.any(String), planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER },
      ])
      expect(delta.newBuildings).toStrictEqual(winnerAlone.newBuildings)
      expect(delta.players).toStrictEqual(new Map())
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
      const delta = resolveTurn(state, createSeededRng(1))

      // Assert
      expect(delta.removedShipIds).toStrictEqual([winner.id])
      expect(delta.ships).toStrictEqual(new Map())
      expect(delta.newShips).toStrictEqual([])
    },
  )

  it.each([ShipType.TRANSPORT, ShipType.COLONY, ShipType.SCOUT])(
    "TR-MSHO-0012 A Move Ship order sets the ship's departure speed to 0.5 × √(thrust / mass) LY per turn. [%s]",
    (type) => {
      // Arrange
      const { thrust, mass } = ShipTraits[type]
      const speed = 0.5 * Math.sqrt(thrust / mass)
      const { world, playerId, planetRef, starRef } = createTravelWorld({ planet: { x: 10, y: 10 }, star: { x: 20, y: 10 } })
      const ship = createShipStub({ type, ownerPlayerId: playerId, x: 10, y: 10, navigation: NavigationState.stationed({ at: planetRef }) })
      const order = createMoveShipOrderStub({ playerId, shipId: ship.id, destination: starRef })
      const idle = createShipStub({ type: ShipType.TRANSPORT, ownerPlayerId: playerId, navigation: ship.navigation, x: 10, y: 10 })
      // Act
      const delta = resolveTurn({ ...world, ships: [idle, ship], orders: [order] }, createSeededRng())
      // Assert
      expect(delta.ships.get(ship.id)).toMatchObject({ x: 10 + speed, y: 10, navigation: { turnsTraveled: 1 } })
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
      const delta = resolveTurn({ ...world, ships: [ship], orders: [order] }, createSeededRng())
      // Assert
      expect(delta.ships).toStrictEqual<typeof delta.ships>(
        new Map([[ship.id, { id: ship.id, ...target, navigation: NavigationState.stationed({ at: starRef }) }]]),
      )
    },
  )

  it.each([
    { from: "planet", to: "star", planet: { x: 10, y: 10 }, star: { x: 12.00001, y: 10 }, x: 12, y: 10, turnsRequired: 2 },
    { from: "planet", to: "star", planet: { x: 10, y: 10 }, star: { x: 16, y: 2 }, x: 11.2, y: 8.4, turnsRequired: 5 },
    { from: "star", to: "planet", planet: { x: 4, y: 18 }, star: { x: 10, y: 10 }, x: 8.8, y: 11.6, turnsRequired: 5 },
  ] as const)(
    "TR-MSHO-0015 If the distance to the destination exceeds the ship's speed, the ship moves at full speed in a straight line toward it on departure and enters transit from its original station to the ordered destination. [$from to $to, planet ($planet.x, $planet.y), star ($star.x, $star.y) at 2 LY/turn]",
    ({ from, to, planet: planetPosition, star: starPosition, x, y, turnsRequired }) => {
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
      const delta = resolveTurn(state, createSeededRng())
      // Assert
      expect(delta.ships.get(ship.id)).toStrictEqual({
        id: ship.id,
        x: expect.closeTo(x, 12),
        y: expect.closeTo(y, 12),
        navigation: NavigationState.inTransit({ origin: bodies[from], destination: bodies[to], turnsTraveled: 1, turnsRequired }),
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
      const delta = resolveTurn({ ...world, players: [other, ...world.players], ships: [ship], orders: [order] }, createSeededRng())
      // Assert
      expect(delta.players).toStrictEqual(new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(-cost) }]]))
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
    const delta = resolveTurn(state, createSeededRng())
    // Assert
    expect(delta.players).toStrictEqual(new Map([[playerId, { id: playerId, creditsDelta: CreditsDelta.create(5 - 7 - 17) }]]))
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
    const delta = resolveTurn(state, createSeededRng())
    const transportAfter = { ...idleTransport, ...delta.ships.get(idleTransport.id) }
    const colonyAfter = { ...idleColony, ...delta.ships.get(idleColony.id) }

    // Assert
    expect(transportAfter).toMatchObject({ id: idleTransport.id, x: 10, y: 10, navigation: NavigationState.stationed({ at: planetRef }) })
    expect(colonyAfter).toMatchObject({
      id: idleColony.id,
      x: 3,
      y: 7,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: target.id }) }),
    })
    expect(delta.removedShipIds).toStrictEqual([claiming.id])
    expect(delta.ships.get(departing.id)).toMatchObject({ x: 12, y: 10 })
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
      navigation: NavigationState.inTransit({ origin: planetRef, destination: starRef, turnsTraveled: 1, turnsRequired: 6 }),
    })
    const state = { ...world, ships: [scout, transport], orders: [order] }
    // Act
    const first = resolveTurn(state, createSeededRng())
    const secondTurn = nextTravelTurnWithoutOrders(state, first)
    const second = resolveTurn(secondTurn, createSeededRng())
    const third = resolveTurn(nextTravelTurnWithoutOrders(secondTurn, second), createSeededRng())
    // Assert
    expect(first.ships.get(scout.id), "Turn 1, scout departs at 4 LY/turn").toMatchObject({
      x: 14,
      y: 10,
      navigation: { turnsTraveled: 1, turnsRequired: 3 },
    })
    expect(second.ships.get(scout.id), "Turn 2, scout travels another 4 LY").toMatchObject({
      x: 18,
      y: 10,
      navigation: { turnsTraveled: 2, turnsRequired: 3 },
    })
    expect(third.ships.get(scout.id), "Turn 3, scout travels the final 3 LY").toStrictEqual({
      id: scout.id,
      x: 21,
      y: 10,
      navigation: NavigationState.stationed({ at: starRef }),
    })
    expect(first.ships.get(transport.id), "Turn 1, transport at 2 LY/turn").toMatchObject({
      x: 14,
      y: 10,
      navigation: { turnsTraveled: 2 },
    })
    expect(second.ships.get(transport.id), "Turn 2, transport at 2 LY/turn").toMatchObject({
      x: 16,
      y: 10,
      navigation: { turnsTraveled: 3 },
    })
    expect(third.ships.get(transport.id), "Turn 3, transport at 2 LY/turn").toMatchObject({
      x: 18,
      y: 10,
      navigation: { turnsTraveled: 4 },
    })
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
      let delta = resolveTurn(current, createSeededRng())
      for (let turn = 2; turn <= turns; turn++) {
        current = nextTravelTurnWithoutOrders(current, delta)
        delta = resolveTurn(current, createSeededRng())
      }
      // Assert
      expect(delta.ships).toStrictEqual<typeof delta.ships>(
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
      const delta = resolveTurn({ ...world, ships: [ship], orders: [] }, createSeededRng())
      // Assert
      expect(delta.ships.get(ship.id)).toStrictEqual({
        id: ship.id,
        x: expect.closeTo(x, 12),
        y: expect.closeTo(y, 12),
        navigation: NavigationState.inTransit({ ...trip, turnsTraveled: 2 }),
      })
    },
  )

  it.each([
    { phase: "continuing", startX: 12, turnsTraveled: 1, endX: 14 },
    { phase: "arrival", startX: 18, turnsTraveled: 4, endX: 20 },
  ] as const)(
    "TR-SHIP-0025 A ship in transit at the start of the turn incurs no additional travel cost. [$phase]",
    ({ phase, startX, turnsTraveled, endX }) => {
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
      const expectedNavigation = {
        continuing: NavigationState.inTransit({ ...trip, turnsTraveled: 2 }),
        arrival: NavigationState.stationed({ at: starRef }),
      }
      // Act
      const delta = resolveTurn({ ...world, ships: [ship], orders: [] }, createSeededRng())
      // Assert
      expect(delta.players).toStrictEqual(new Map())
      expect(delta.ships.get(ship.id)).toStrictEqual({ id: ship.id, x: endX, y: 10, navigation: expectedNavigation[phase] })
    },
  )
})

function singleBuildStateAtCurrentPrice(buildingType: BuildingType): { playerId: PlayerId; gameState: GameState } {
  const player = createPlayerStub({ credits: 100 })
  const planet = createPlanetStub({ ownerPlayerId: player.id, area: 2 })
  const draft = createBuildStructureDraftOrderStub({ playerId: player.id, planetId: planet.id, area: 2, buildingType })
  const gameState = createGameStateStub({
    players: [player],
    planets: [planet],
    buildings: [createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })],
    orders: [createBuildStructureOrderStub({ ...draft, cost: calculateBuildStructureOrderCost(draft) })],
  })
  return { playerId: player.id, gameState }
}

function planetWithTradeCenters(ownerPlayerId: PlayerId | null, count: number): { planet: Planet; buildings: Building[] } {
  const planet = createPlanetStub({ ownerPlayerId, area: 6 })
  const buildingTypes = [BuildingType.COMMAND_CENTER, ...Array.from({ length: count }, () => BuildingType.TRADE_CENTER)]
  const buildings = buildingTypes.map((type, index) => createBuildingStub({ planetId: planet.id, area: index + 1, type }))
  return { planet, buildings }
}

function nextTravelTurnWithoutOrders(state: GameState, delta: GameStateDelta): GameState {
  return {
    ...state,
    turn: TurnNumber.create(delta.turn + 1),
    orders: [],
    ships: state.ships.map((ship) => ({ ...ship, ...delta.ships.get(ship.id) })),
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
