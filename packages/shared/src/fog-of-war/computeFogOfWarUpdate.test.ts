import { Assert } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { createGameStateStub } from "#shared/domain/games/GameState.stub.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import { PlanetPreset } from "#shared/domain/world/planets/PlanetPreset.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { StarPreset } from "#shared/domain/world/stars/StarPreset.ts"
import { PlanetRules } from "#shared/game-rules/planets/PlanetRules.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import { createTargetStub } from "./computeFogOfWarUpdate.stub.ts"
import { computeFogOfWarUpdate, type PlayerFogOfWarUpdate } from "./computeFogOfWarUpdate.ts"

const bodyTypes = ["star", "planet"] as const

describe("computeFogOfWarUpdate", () => {
  it("VIS-0001 When there are no movements, Visibility returns observations of all bodies in vision and the visible ship IDs for every player.", () => {
    // Arrange
    const home = createPlanetStub({ ownerPlayerId: PlayerId.create(), x: 20 })
    Assert.isDefined(home.ownerPlayerId)
    const star = createStarStub({ x: 20 })
    const ship = createShipStub()
    const nearby = createPlanetStub({ x: 1 })
    const spectator = PlayerId.create()
    const gameState = createGameStateStub({
      players: [
        createPlayerStub({ id: ship.ownerPlayerId }),
        createPlayerStub({ id: home.ownerPlayerId }),
        createPlayerStub({ id: spectator }),
      ],
      planets: [home, nearby],
      stars: [star, createStarStub({ x: 50 })],
      ships: [ship],
    })
    // Act
    const reports = computeFogOfWarUpdate(gameState, [])
    // Assert
    expect(reports).toHaveLength(3)
    expect(reports).toStrictEqual(
      expect.arrayContaining([
        {
          playerId: ship.ownerPlayerId,
          planetObservations: [expect.objectContaining({ planetId: nearby.id })],
          starObservations: [],
          visibleShipIds: [ship.id],
        },
        {
          playerId: home.ownerPlayerId,
          planetObservations: [expect.objectContaining({ planetId: home.id })],
          starObservations: [expect.objectContaining({ starId: star.id })],
          visibleShipIds: [],
        },
        { playerId: spectator, planetObservations: [], starObservations: [], visibleShipIds: [] },
      ]),
    )
  })

  it.each(bodyTypes)("VIS-0002 When there are no movements, every observation has visibleAtObservation: true. [%s]", (kind) => {
    // Arrange
    const ship = createShipStub()
    const targets = createTargetStub(kind, [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ])
    const gameState = createGameStateStub({ ...targets, players: [createPlayerStub({ id: ship.ownerPlayerId })], ships: [ship] })
    // Act
    const [report] = computeFogOfWarUpdate(gameState, [])
    // Assert
    Assert.isDefined(report)
    const bodies = observations(report)
    expect(bodies.map((body) => body.id).sort()).toStrictEqual(targets.ids.toSorted())
    expect(bodies.map((body) => body.visibleAtObservation)).toStrictEqual([true, true])
  })

  it.each(bodyTypes)("VIS-0003 Each observation's `observedTurn` equals the supplied turn number. [%s]", (kind) => {
    // Arrange
    const ship = createShipStub({ x: 10 })
    const targets = createTargetStub(kind, [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ])
    const turn = TurnNumber.create(14)
    const gameState = createGameStateStub({
      ...targets,
      turn,
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      ships: [ship],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const [report] = computeFogOfWarUpdate(gameState, movements)
    // Assert
    Assert.isDefined(report)
    const bodies = observations(report)
    expect(bodies.map((body) => body.id).sort()).toStrictEqual(targets.ids.toSorted())
    expect(bodies.map((body) => body.observedTurn)).toStrictEqual([turn, turn])
  })

  it.each(bodyTypes)(
    "VIS-SCAN-0004 An owned planet provides scan coverage wherever the distance from its center is less than or equal to its scan range. [%s]",
    (kind) => {
      // Arrange
      const playerId = PlayerId.create()
      const planet = createPlanetStub({ ownerPlayerId: playerId, x: 6, y: 8 })
      const range = PlanetRules.scanRange(playerId, planet)
      const targets = createTargetStub(kind, [
        { x: planet.x, y: planet.y - range },
        { x: planet.x + range / 2, y: planet.y },
        { x: planet.x + 0.6 * range, y: planet.y + 0.6 * range },
        { x: planet.x, y: planet.y + range + 0.0001 },
        { x: planet.x + range, y: planet.y + range },
      ])
      const [edge, interior, diagonal, beyond, corner] = targets.ids
      const gameState = createGameStateStub({
        players: [createPlayerStub({ id: playerId })],
        stars: targets.stars,
        planets: [planet, ...targets.planets],
      })
      // Act
      const [report] = computeFogOfWarUpdate(gameState, [])
      // Assert
      Assert.isDefined(report)
      const observed = observations(report).map((body) => body.id)
      expect(observed, "Scan source").toContain(planet.id)
      expect(observed, `${kind} at scan boundary, ${range} LY`).toContain(edge)
      expect(observed, `${kind} halfway to boundary, ${range / 2} LY`).toContain(interior)
      expect(observed, `${kind} inside diagonal, ${Math.SQRT2 * 0.6 * range} LY`).toContain(diagonal)
      expect(observed, `${kind} just outside boundary, ${range + 0.0001} LY`).not.toContain(beyond)
      expect(observed, `${kind} outside diagonal, ${Math.SQRT2 * range} LY`).not.toContain(corner)
    },
  )

  it.each(bodyTypes)(
    "VIS-SCAN-0005 An owned ship provides scan coverage wherever the distance from its current position is less than or equal to its scan range. [%s]",
    (kind) => {
      // Arrange
      const ship = createShipStub({ x: 6, y: 8, type: ShipType.SCOUT })
      const range = ShipRules.scanRange(ship.ownerPlayerId, ship)
      const targets = createTargetStub(kind, [
        { x: ship.x - range, y: ship.y },
        { x: ship.x, y: ship.y + range / 2 },
        { x: ship.x + 0.6 * range, y: ship.y + 0.6 * range },
        { x: ship.x + range + 0.0001, y: ship.y },
        { x: ship.x + range, y: ship.y + range },
      ])
      const [edge, interior, diagonal, beyond, corner] = targets.ids
      const gameState = createGameStateStub({ ...targets, players: [createPlayerStub({ id: ship.ownerPlayerId })], ships: [ship] })
      // Act
      const [report] = computeFogOfWarUpdate(gameState, [])
      // Assert
      Assert.isDefined(report)
      const observed = observations(report).map((body) => body.id)
      expect(observed, `${kind} at scan boundary, ${range} LY`).toContain(edge)
      expect(observed, `${kind} halfway to boundary, ${range / 2} LY`).toContain(interior)
      expect(observed, `${kind} inside diagonal, ${Math.SQRT2 * 0.6 * range} LY`).toContain(diagonal)
      expect(observed, `${kind} just outside boundary, ${range + 0.0001} LY`).not.toContain(beyond)
      expect(observed, `${kind} outside diagonal, ${Math.SQRT2 * range} LY`).not.toContain(corner)
    },
  )

  it("VIS-SCAN-0006 A planet or ship the player does not own provides no scan coverage.", () => {
    // Arrange
    const viewer = PlayerId.create()
    const other = PlayerId.create()
    const ship = createShipStub({ ownerPlayerId: other, x: 10 })
    const planets = [createPlanetStub({ ownerPlayerId: other }), createPlanetStub({ x: 20 })]
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: viewer })],
      ships: [ship],
      planets,
      stars: [createStarStub(), createStarStub({ x: 10 }), createStarStub({ x: 20 })],
    })
    // Act
    const reports = computeFogOfWarUpdate(gameState, [])
    // Assert
    expect(reports).toStrictEqual([{ playerId: viewer, planetObservations: [], starObservations: [], visibleShipIds: [] }])
  })

  it.each(bodyTypes)(
    "VIS-SCAN-0007 A moving ship surveys a star or planet for its owner when the shortest distance to the traveled segment is at most the ship's scan range. [%s]",
    (kind) => {
      // Arrange
      const scout = createShipStub({ x: 10, y: 20, type: ShipType.SCOUT })
      const transport = createShipStub({ x: 40, y: 40, type: ShipType.TRANSPORT, ownerPlayerId: scout.ownerPlayerId })
      const diagonal = createShipStub({ x: 70, y: 70, type: ShipType.SCOUT, ownerPlayerId: scout.ownerPlayerId })
      const diagonalTransport = createShipStub({ x: 50.75, y: 51, type: ShipType.TRANSPORT, ownerPlayerId: scout.ownerPlayerId })
      const pointOnTrip = { x: 50.3, y: 50.4 }
      const perpendicular = { x: 0.8, y: -0.6 }
      const range = ShipRules.scanRange(scout.ownerPlayerId, scout)
      const transportRange = ShipRules.scanRange(transport.ownerPlayerId, transport)
      const cases = [
        { x: 10, y: 10 - range, location: "Scout start", distance: range, expectedCount: 1 },
        { x: 10 + range, y: 15, location: "Scout midpoint", distance: range, expectedCount: 1 },
        { x: 10, y: 20 + range, location: "Scout end", distance: range, expectedCount: 1 },
        { x: 10 - range / 2, y: 14, location: "Inside scout survey", distance: range / 2, expectedCount: 1 },
        { x: 10, y: 10 - range - 0.0001, location: "Before scout start", distance: range + 0.0001, expectedCount: 0 },
        { x: 10 + range + 0.0001, y: 15, location: "Outside scout midpoint", distance: range + 0.0001, expectedCount: 0 },
        { x: 10, y: 20 + range + 0.0001, location: "Beyond scout end", distance: range + 0.0001, expectedCount: 0 },
        { x: 12, y: 15, location: "Perpendicular to scout trip", distance: 2, expectedCount: 1 },
        { x: 35, y: 40 + transportRange, location: "Transport midpoint", distance: transportRange, expectedCount: 1 },
        {
          x: 35,
          y: 40 + transportRange + 0.0001,
          location: "Outside transport midpoint",
          distance: transportRange + 0.0001,
          expectedCount: 0,
        },
        { x: 35, y: 42, location: "Perpendicular to transport trip", distance: 2, expectedCount: 0 },
        {
          x: pointOnTrip.x + perpendicular.x * transportRange,
          y: pointOnTrip.y + perpendicular.y * transportRange,
          location: "Diagonal transport survey boundary",
          distance: transportRange,
          expectedCount: 1,
        },
        {
          x: pointOnTrip.x + perpendicular.x * (transportRange + 0.0001),
          y: pointOnTrip.y + perpendicular.y * (transportRange + 0.0001),
          location: "Outside diagonal transport survey",
          distance: transportRange + 0.0001,
          expectedCount: 0,
        },
        {
          x: 65 + 0.6 * range,
          y: 65 - 0.6 * range,
          location: "Diagonal trip midpoint",
          distance: Math.SQRT2 * 0.6 * range,
          expectedCount: 1,
        },
      ]
      const targets = createTargetStub(
        kind,
        cases.map(({ x, y }) => ({ x, y })),
      )
      const rival = PlayerId.create()
      const gameState = createGameStateStub({
        ...targets,
        players: [createPlayerStub({ id: scout.ownerPlayerId }), createPlayerStub({ id: rival })],
        ships: [transport, scout, diagonal, diagonalTransport],
      })
      const movements = [
        { shipId: scout.id, from: { x: 10, y: 10 }, to: scout },
        { shipId: transport.id, from: { x: 30, y: 40 }, to: transport },
        { shipId: diagonal.id, from: { x: 60, y: 60 }, to: diagonal },
        { shipId: diagonalTransport.id, from: { x: 50, y: 50 }, to: diagonalTransport },
      ]
      // Act
      const reports = computeFogOfWarUpdate(gameState, movements)
      // Assert
      const owner = reports.find((report) => report.playerId === scout.ownerPlayerId)
      const other = reports.find((report) => report.playerId === rival)
      Assert.isDefined(owner)
      Assert.isDefined(other)
      const observed = observations(owner)
      for (const [index, { x, y, location, distance, expectedCount }] of cases.entries()) {
        const targetId = targets.ids[index]
        Assert.isDefined(targetId)
        expect(
          observed.filter((body) => body.id === targetId),
          `${location}, ${kind} at (${x}, ${y}), ${distance} LY from segment`,
        ).toHaveLength(expectedCount)
      }
      expect(observations(other)).toStrictEqual([])
    },
  )

  it.each(bodyTypes)(
    "VIS-SCAN-0008 Multiple scan sources or surveys observing the same body produce one observation per player. [%s]",
    (kind) => {
      // Arrange
      const alice = PlayerId.create()
      const bob = PlayerId.create()
      const ships = [
        createShipStub({ ownerPlayerId: alice }),
        createShipStub({ ownerPlayerId: alice, x: 1 }),
        createShipStub({ ownerPlayerId: bob, x: 6 }),
        createShipStub({ ownerPlayerId: bob, x: -6 }),
      ]
      const targets = createTargetStub(kind, [{ x: 0, y: 0 }])
      const gameState = createGameStateStub({
        ...targets,
        players: [createPlayerStub({ id: alice }), createPlayerStub({ id: bob })],
        ships,
      })
      const movements = ships
        .filter((ship) => ship.ownerPlayerId === bob)
        .map((ship) => ({ shipId: ship.id, from: { x: -ship.x, y: 0 }, to: ship }))
      // Act
      const reports = computeFogOfWarUpdate(gameState, movements)
      // Assert
      expect(reports.map((report) => report.playerId).sort()).toStrictEqual([alice, bob].sort())
      for (const report of reports) {
        expect(observations(report).map((body) => body.id)).toStrictEqual(targets.ids)
      }
    },
  )

  it.each(bodyTypes)("VIS-SCAN-0009 A surveyed body outside the player's vision has visibleAtObservation: false. [%s]", (kind) => {
    // Arrange
    const ship = createShipStub({ x: 8, y: 8 })
    const targets = createTargetStub(kind, [
      { x: 4, y: 4 },
      { x: 0, y: 6 },
    ])
    const gameState = createGameStateStub({
      ...targets,
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      ships: [ship],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const [report] = computeFogOfWarUpdate(gameState, movements)
    // Assert
    Assert.isDefined(report)
    expect(observations(report)).toMatchObject([{ id: targets.ids[0], visibleAtObservation: false }])
  })

  it.each(bodyTypes)("VIS-SCAN-0010 A surveyed body in the player's vision has visibleAtObservation: true. [%s]", (kind) => {
    // Arrange
    const ship = createShipStub({ x: 10 })
    const second = createShipStub({ ownerPlayerId: ship.ownerPlayerId, x: 4 })
    const targets = createTargetStub(kind, [
      { x: 4, y: 0 },
      { x: 10, y: 0 },
    ])
    const gameState = createGameStateStub({
      ...targets,
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      ships: [ship, second],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const [report] = computeFogOfWarUpdate(gameState, movements)
    // Assert
    Assert.isDefined(report)
    const bodies = observations(report)
    expect(bodies.map((body) => body.id).sort()).toStrictEqual(targets.ids.toSorted())
    expect(bodies.map((body) => body.visibleAtObservation)).toStrictEqual([true, true])
  })

  it("VIS-SCAN-0011 Each player receives one observation marked visible for each body in vision, including their own.", () => {
    // Arrange
    const alice = PlayerId.create()
    const bob = PlayerId.create()
    const first = createPlanetStub({ ownerPlayerId: alice, x: 1 })
    const second = createPlanetStub({ ownerPlayerId: bob, x: 2 })
    const star = createStarStub()
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: alice }), createPlayerStub({ id: bob })],
      planets: [first, second],
      stars: [star],
    })
    // Act
    const reports = computeFogOfWarUpdate(gameState, [])
    // Assert
    expect(reports.map((report) => report.playerId).sort()).toStrictEqual([alice, bob].sort())
    for (const report of reports) {
      const bodies = observations(report)
      expect(bodies.map((body) => body.id).sort()).toStrictEqual([first.id, second.id, star.id].sort())
      expect(bodies.map((body) => body.visibleAtObservation)).toStrictEqual([true, true, true])
    }
  })

  it("VIS-PLNT-0012 Each planet observation includes its supplied name, preset, owner, biome, exact area, metal production, remaining deposit and complete building list.", () => {
    // Arrange
    const ship = createShipStub({ x: 10 })
    const planet = createPlanetStub({
      ownerPlayerId: PlayerId.create(),
      name: "Rhea",
      preset: PlanetPreset.MARS,
      biome: PlanetBiome.METALLIC,
      area: 5,
      metalProduction: 3,
      metalDeposit: 19,
    })
    const visible = createPlanetStub({ x: 10, area: 4 })
    const mine = createBuildingStub({ planetId: planet.id, area: 4, type: BuildingType.MINE })
    const command = createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })
    const other = createBuildingStub({ planetId: visible.id, area: 2, type: BuildingType.SHIPYARD })
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      ships: [ship],
      planets: [planet, visible],
      buildings: [mine, other, command],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const [report] = computeFogOfWarUpdate(gameState, movements)
    // Assert
    Assert.isDefined(report)
    expect(report.planetObservations).toHaveLength(2)
    expect(report.planetObservations.find((body) => body.planetId === planet.id)).toStrictEqual({
      planetId: planet.id,
      observedTurn: gameState.turn,
      visibleAtObservation: false,
      name: "Rhea",
      preset: PlanetPreset.MARS,
      ownerPlayerId: planet.ownerPlayerId,
      biome: PlanetBiome.METALLIC,
      area: 5,
      metalProduction: 3,
      metalDeposit: 19,
      buildings: expect.arrayContaining([mine, command]),
    })
    expect(report.planetObservations.find((body) => body.planetId === planet.id)?.buildings).toHaveLength(2)
    expect(report.planetObservations.find((body) => body.planetId === visible.id)).toStrictEqual({
      planetId: visible.id,
      observedTurn: gameState.turn,
      visibleAtObservation: true,
      name: visible.name,
      preset: visible.preset,
      ownerPlayerId: null,
      biome: visible.biome,
      area: visible.area,
      metalProduction: visible.metalProduction,
      metalDeposit: visible.metalDeposit,
      buildings: [other],
    })
  })

  it("VIS-SHIP-0013 Each player receives exactly the IDs of ships within their scan coverage, including their own ships, without duplicates.", () => {
    // Arrange
    const ship = createShipStub({ x: 10, type: ShipType.SCOUT })
    const alice = ship.ownerPlayerId
    const bob = PlayerId.create()
    const range = ShipRules.scanRange(alice, ship)
    const planet = createPlanetStub({ ownerPlayerId: alice, x: 9 })
    const planetRange = PlanetRules.scanRange(alice, planet)
    const planetOnly = createShipStub({ ownerPlayerId: bob, x: planet.x, y: planetRange })
    const overlap = createShipStub({ ownerPlayerId: bob, x: 10 })
    const edge = createShipStub({ ownerPlayerId: bob, x: 10 + range })
    const beyond = createShipStub({ ownerPlayerId: bob, x: 10 + range + 0.0001 })
    const alongRoute = createShipStub({ ownerPlayerId: bob, x: 2 })
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: alice }), createPlayerStub({ id: bob })],
      planets: [planet],
      ships: [ship, overlap, edge, beyond, alongRoute, planetOnly],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const reports = computeFogOfWarUpdate(gameState, movements)
    // Assert
    expect(reports.find((report) => report.playerId === alice)?.visibleShipIds.toSorted()).toStrictEqual(
      [ship.id, overlap.id, edge.id, planetOnly.id].sort(),
    )
    expect(reports.find((report) => report.playerId === bob)?.visibleShipIds.toSorted()).toStrictEqual(
      [ship.id, overlap.id, edge.id, beyond.id, alongRoute.id, planetOnly.id].sort(),
    )
  })

  it("VIS-STAR-0014 Each star observation includes its supplied name and preset.", () => {
    // Arrange
    const ship = createShipStub({ x: 10 })
    const sun = createStarStub({ name: "Sun", preset: StarPreset.SOL })
    const other = createStarStub({ name: "Rigel", preset: StarPreset.NONE, x: 10 })
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      stars: [sun, other],
      ships: [ship],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const [report] = computeFogOfWarUpdate(gameState, movements)
    // Assert
    Assert.isDefined(report)
    expect(report.starObservations).toHaveLength(2)
    expect(report.starObservations).toStrictEqual(
      expect.arrayContaining([
        { starId: sun.id, name: "Sun", preset: StarPreset.SOL, observedTurn: gameState.turn, visibleAtObservation: false },
        { starId: other.id, name: "Rigel", preset: StarPreset.NONE, observedTurn: gameState.turn, visibleAtObservation: true },
      ]),
    )
  })
})

function observations(report: PlayerFogOfWarUpdate): Array<{ id: string; visibleAtObservation: boolean; observedTurn: TurnNumber }> {
  return [
    ...report.starObservations.map(({ starId, visibleAtObservation, observedTurn }) => ({
      id: starId,
      visibleAtObservation,
      observedTurn,
    })),
    ...report.planetObservations.map(({ planetId, visibleAtObservation, observedTurn }) => ({
      id: planetId,
      visibleAtObservation,
      observedTurn,
    })),
  ]
}
