import { describe, expect, it } from "vitest"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createBuildStructureDraftOrderStub } from "#shared/domain/orders/DraftOrder.stub.ts"
import { createMoveShipOrderStub, createBuildStructureOrderStub } from "#shared/domain/orders/Order.stub.ts"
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
import { calculateBuildStructureOrderCost } from "#shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"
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

  it.each(Object.values(BuildingType))("TR-BSO-0002 A build order adds the building on the target planet hex. [%s]", (buildingType) => {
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

describe("ship travel", () => {
  it.each([
    { type: ShipType.TRANSPORT, cargoMass: 0, speed: 2 },
    { type: ShipType.COLONY, cargoMass: 0, speed: 2 },
    { type: ShipType.SCOUT, cargoMass: 0, speed: 4 },
    { type: ShipType.TRANSPORT, cargoMass: 5, speed: 4 / 3 },
    { type: ShipType.TRANSPORT, cargoMass: 12, speed: 1 },
    { type: ShipType.SCOUT, cargoMass: 0.75, speed: 2 },
  ])(
    "TR-MSO-0012 A Move Ship order sets the ship’s departure speed to 0.5 × √(thrust / total mass) LY per turn. Total mass is the empty ship mass plus the mass of cargo aboard at departure. [$type, $cargoMass]",
    ({ type, cargoMass, speed }) => {
      // Arrange
      const { state } = tripFrom10x10({ phase: "departure", type, cargoMass })
      // Act
      const delta = resolveTurn(state, createSeededRng())
      // Assert
      expect(delta.movedShips).toMatchObject([{ navigation: { speed, turnsTraveled: 1 } }])
    },
  )

  it.each([
    { dx: 6, dy: -8, x: 11.2, y: 8.4 },
    { dx: -0.3, dy: 0.4, x: 9.7, y: 10.4 },
  ])(
    "TR-MSO-0013 On the departure turn, a Move Ship order moves the ship in a straight line from its stationed body's position toward the destination by the smaller of its speed and the distance to the destination. [$dx]",
    ({ dx, dy, x, y }) => {
      // Arrange
      const { state } = tripFrom10x10({ phase: "departure", type: ShipType.TRANSPORT, dx, dy })
      // Act
      const delta = resolveTurn(state, createSeededRng())
      // Assert
      expect(delta.movedShips).toMatchObject([{ x, y }])
    },
  )

  it.each([0.00001, 1.9, 2])(
    "TR-MSO-0014 If the distance from the origin to the destination is less than or equal to the ship's speed, the ship ends the departure turn stationed at the destination. [%s]",
    (dx) => {
      // Arrange
      const { state, ship, destination, star } = tripFrom10x10({ phase: "departure", type: ShipType.TRANSPORT, dx, dy: 0 })
      // Act
      const delta = resolveTurn(state, createSeededRng())
      // Assert
      expect(delta.movedShips).toStrictEqual([
        { ...ship, x: star.x, y: star.y, navigation: NavigationState.stationed({ at: destination }) },
      ])
    },
  )

  it.each([2.00001, 40])(
    "TR-MSO-0015 If the distance from the origin to the destination exceeds the ship's speed, the ship ends the departure turn in transit from its original station to the ordered destination. [%s]",
    (dx) => {
      // Arrange
      const { state, origin, destination } = tripFrom10x10({ phase: "departure", type: ShipType.TRANSPORT, dx, dy: 0 })
      // Act
      const delta = resolveTurn(state, createSeededRng())
      // Assert
      expect(delta.movedShips.map((ship) => ship.navigation)).toStrictEqual([
        NavigationState.inTransit({ origin, destination, speed: 2, turnsTraveled: 1 }),
      ])
    },
  )

  it.each([
    { dx: 1, fare: 7 },
    { dx: 10, fare: 17 },
  ])(
    "TR-MSO-0016 A Move Ship order deducts the committed fare from the submitting player's credits once, on the departure turn. [$fare]",
    ({ dx, fare }) => {
      // Arrange
      const { state, ship } = tripFrom10x10({ phase: "departure", type: ShipType.TRANSPORT, dx, dy: 0, fare })
      const other = createPlayerStub()
      const start = { ...state, players: [other, ...state.players] }
      // Act
      const delta = resolveTurn(start, createSeededRng())
      // Assert
      expect(delta.players).toStrictEqual(
        new Map([[ship.ownerPlayerId, { id: ship.ownerPlayerId, creditsDelta: CreditsDelta.create(-fare) }]]),
      )
    },
  )

  it("TR-MSO-0017 The fare deduction adds to all other credit changes for that player during the same turn.", () => {
    // Arrange
    const { state, ship, planet } = tripFrom10x10({ phase: "departure", type: ShipType.TRANSPORT, fare: 17 })
    const planetId = planet.id
    const building = createBuildingStub({ planetId, type: BuildingType.TRADE_CENTER, area: 1 })
    const build = createBuildStructureOrderStub({
      planetId,
      playerId: ship.ownerPlayerId,
      area: 2,
      cost: 7,
      buildingType: BuildingType.MINE,
    })
    // Act
    const delta = resolveTurn(
      {
        ...state,
        buildings: [building, createBuildingStub({ planetId, area: 3, type: BuildingType.COMMAND_CENTER })],
        orders: [build, ...state.orders],
      },
      createSeededRng(),
    )
    // Assert
    expect(delta.players.get(ship.ownerPlayerId)?.creditsDelta).toBe(5 - 7 - 17)
  })

  it.each([
    { speed: 1.25, dx: 9, step: 1.25 },
    { speed: 3, dx: 5, step: 2 },
  ])("TR-SHIP-0018 A ship's speed is the maximum distance in light-years it can travel in one turn. [$speed]", ({ speed, dx, step }) => {
    // Arrange
    const { state, ship } = tripFrom10x10({ phase: "transit", type: ShipType.TRANSPORT, dx, dy: 0, turnsTraveled: 1, speed })
    // Act
    const [moved] = resolveTurn(state, createSeededRng()).movedShips
    // Assert
    expect(moved).toMatchObject({ x: ship.x + step, y: ship.y })
  })

  it("TR-SHIP-0019 A ship stationed at the start of the turn without a Move Ship order remains stationed at the same body.", () => {
    // Arrange
    const { state, ship, origin } = tripFrom10x10({ phase: "departure", type: ShipType.TRANSPORT })
    const idle = createShipStub({
      ownerPlayerId: ship.ownerPlayerId,
      navigation: NavigationState.stationed({ at: origin }),
      x: ship.x,
      y: ship.y,
    })
    // Act
    const delta = resolveTurn({ ...state, ships: [idle, ship] }, createSeededRng())
    // Assert
    expect(delta.movedShips.map((s) => s.id)).toStrictEqual([ship.id])
    expect(idle.navigation).toStrictEqual(NavigationState.stationed({ at: origin }))
  })

  it.each([
    { phase: "departure", turnsTraveled: 0 },
    { phase: "transit", turnsTraveled: 1 },
  ] as const)("TR-SHIP-0020 A ship moves at most once per turn, including the departure turn. [$phase]", ({ phase, turnsTraveled }) => {
    // Arrange
    const { state, ship } = tripFrom10x10({
      phase,
      speed: 2,
      type: ShipType.TRANSPORT,
      turnsTraveled,
      dx: 10,
      dy: 0,
    })
    // Act
    const delta = resolveTurn(state, createSeededRng())
    // Assert
    expect(delta.movedShips).toMatchObject([{ id: ship.id, x: ship.x + 2, y: ship.y, navigation: { turnsTraveled: turnsTraveled + 1 } }])
  })

  it("TR-SHIP-0021 A ship in transit retains its departure speed until it reaches its destination.", () => {
    // Arrange
    const { state } = tripFrom10x10({ phase: "transit", type: ShipType.TRANSPORT, turnsTraveled: 1, speed: 1.25, dx: 10, dy: 0 })
    // Act
    const first = resolveTurn(state, createSeededRng())
    const second = resolveTurn({ ...state, ships: first.movedShips }, createSeededRng())
    // Assert
    expect(first.movedShips).toMatchObject([{ x: 12.5, navigation: { speed: 1.25 } }])
    expect(second.movedShips).toMatchObject([{ x: 13.75, navigation: { speed: 1.25 } }])
  })

  it.each([
    { turnsTraveled: 1, x: 7.6, y: 13.2 },
    { turnsTraveled: 4, x: 4, y: 18 },
  ])(
    "TR-SHIP-0022 A ship in transit at the start of the turn moves in a straight line from its current position toward its destination by the smaller of its speed and the remaining distance at the start of the turn. [$turnsTraveled]",
    ({ turnsTraveled, x, y }) => {
      // Arrange
      const { state } = tripFrom10x10({ phase: "transit", speed: 2, type: ShipType.TRANSPORT, dx: -6, dy: 8, turnsTraveled })
      // Act
      const delta = resolveTurn(state, createSeededRng())
      // Assert
      expect(delta.movedShips).toMatchObject([{ x, y }])
    },
  )

  it.each([3, 4])(
    "TR-SHIP-0023 If a ship starts the turn in transit and the remaining distance at the start of the turn is less than or equal to its speed, it ends the turn stationed at the destination. [%s]",
    (dx) => {
      // Arrange
      const { state, destination } = tripFrom10x10({ phase: "transit", speed: 2, type: ShipType.TRANSPORT, dx, dy: 0, turnsTraveled: 1 })
      // Act
      const delta = resolveTurn(state, createSeededRng())
      // Assert
      expect(delta.movedShips.map((s) => s.navigation)).toStrictEqual([NavigationState.stationed({ at: destination })])
    },
  )

  it.each([4.00001, 10])(
    "TR-SHIP-0024 If a ship starts the turn in transit and the remaining distance at the start of the turn exceeds its speed, it ends the turn in transit with the same origin and destination. [%s]",
    (dx) => {
      // Arrange
      const { state, origin, destination } = tripFrom10x10({
        phase: "transit",
        speed: 2,
        type: ShipType.TRANSPORT,
        dx,
        dy: 0,
        turnsTraveled: 1,
      })
      // Act
      const delta = resolveTurn(state, createSeededRng())
      // Assert
      expect(delta.movedShips.map((s) => s.navigation)).toStrictEqual([
        NavigationState.inTransit({ origin, destination, speed: 2, turnsTraveled: 2 }),
      ])
    },
  )

  it.each([1, 4])("TR-SHIP-0025 A ship in transit at the start of the turn incurs no additional travel cost. [%s]", (turnsTraveled) => {
    // Arrange
    const { state } = tripFrom10x10({ phase: "transit", speed: 2, type: ShipType.TRANSPORT, turnsTraveled })
    // Act
    const delta = resolveTurn(state, createSeededRng())
    // Assert
    expect(delta.players).toStrictEqual(new Map())
    expect(delta.movedShips).toHaveLength(1)
  })

  it("TR-SHIP-0026 After each movement step, the ship’s x and y equal the endpoint of the segment it traveled that turn.", () => {
    // Arrange
    const { state } = tripFrom10x10({ phase: "departure", type: ShipType.TRANSPORT, dx: 3, dy: -4 })
    // Act
    const first = resolveTurn(state, createSeededRng())
    const second = resolveTurn({ ...state, orders: [], ships: first.movedShips }, createSeededRng())
    const third = resolveTurn({ ...state, orders: [], ships: second.movedShips }, createSeededRng())
    // Assert
    expect(first.movedShips).toMatchObject([{ x: 11.2, y: 8.4 }])
    expect(second.movedShips).toMatchObject([{ x: 12.4, y: 6.8 }])
    expect(third.movedShips).toMatchObject([{ x: 13, y: 6 }])
  })

  it.each([
    { dx: 0.3123456789, dy: 0.5, cargoMass: 0, turns: 1 },
    { dx: 0.3123456789, dy: 2.5, cargoMass: 0, turns: 2 },
    { dx: 8, dy: 0, cargoMass: 5, turns: 6 },
  ])(
    "TR-SHIP-0027 On arrival, the ship’s x and y equal the destination’s exact position and the ship no longer has an active trip. [$turns turns]",
    ({ dx, dy, cargoMass, turns }) => {
      // Arrange
      const { state, ship, star, destination } = tripFrom10x10({ phase: "departure", dx, dy, cargoMass, type: ShipType.TRANSPORT })
      // Act
      let delta = resolveTurn(state, createSeededRng())
      for (let turn = 2; turn <= turns; turn++) {
        delta = resolveTurn({ ...state, turn: TurnNumber.create(turn), orders: [], ships: delta.movedShips }, createSeededRng())
      }
      // Assert
      expect(delta.movedShips).toStrictEqual([
        { ...ship, x: star.x, y: star.y, navigation: NavigationState.stationed({ at: destination }) },
      ])
    },
  )
})

function tripFrom10x10({
  phase,
  fare = 17,
  dx = 6,
  dy = 8,
  speed = 2,
  turnsTraveled = 0,
  type = ShipType.TRANSPORT,
  cargoMass = 0,
}: {
  phase: "departure" | "transit"
  fare?: number
  dx?: number
  dy?: number
  speed?: number
  turnsTraveled?: number
  type?: ShipType
  cargoMass?: number
}): {
  state: GameState
  ship: ReturnType<typeof createShipStub>
  origin: BodyRef
  destination: BodyRef
  planet: Planet
  star: ReturnType<typeof createStarStub>
} {
  const player = createPlayerStub({ credits: 100 })
  const planet = createPlanetStub({ ownerPlayerId: player.id, area: 3, x: 10, y: 10 })
  const star = createStarStub({ x: 10 + dx, y: 10 + dy })
  const origin = BodyRef.planet({ planetId: planet.id })
  const destination = BodyRef.star({ starId: star.id })
  const navigation =
    phase === "departure"
      ? NavigationState.stationed({ at: origin })
      : NavigationState.inTransit({ origin, destination, speed, turnsTraveled })
  const fraction = (turnsTraveled * speed) / Math.hypot(dx, dy)
  const ship = createShipStub({ ownerPlayerId: player.id, type, cargoMass, navigation, x: 10 + dx * fraction, y: 10 + dy * fraction })
  const orders = phase === "departure" ? [createMoveShipOrderStub({ shipId: ship.id, destination, playerId: player.id, cost: fare })] : []
  const state = createGameStateStub({ players: [player], ships: [ship], planets: [planet], stars: [star], orders })
  return { state, ship, origin, destination, planet, star }
}
