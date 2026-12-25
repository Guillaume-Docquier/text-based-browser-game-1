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
import { computeFogOfWarUpdates } from "./computeFogOfWarUpdates.ts"

describe("computeFogOfWarUpdates", () => {
  it("FOW-0001 When there are no ship movements, each player receives a Fog of War Update containing observations of all stars and planets in their vision and the IDs of all visible ships.", () => {
    // Arrange
    const home = createPlanetStub({ ownerPlayerId: PlayerId.create(), x: 20, y: 0 })
    Assert.isDefined(home.ownerPlayerId)
    const star = createStarStub({ x: 20, y: 0 })
    const ship = createShipStub({ x: 0, y: 0, type: ShipType.TRANSPORT })
    const nearby = createPlanetStub({ x: 1, y: 0 })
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
    const reports = computeFogOfWarUpdates(gameState, [])
    // Assert
    expect(reports).toMatchObject([
      {
        playerId: ship.ownerPlayerId,
        planetObservations: [{ planetId: nearby.id, visibleAtObservation: true }],
        starObservations: [],
        visibleShipIds: [ship.id],
      },
      {
        playerId: home.ownerPlayerId,
        planetObservations: [{ planetId: home.id, visibleAtObservation: true }],
        starObservations: [{ starId: star.id, visibleAtObservation: true }],
        visibleShipIds: [],
      },
      { playerId: spectator, planetObservations: [], starObservations: [], visibleShipIds: [] },
    ])
  })

  it("FOW-0002 When there are no ship movements, every observation has `visibleAtObservation` set to `true`.", () => {
    // Arrange
    const ship = createShipStub({ x: 0, y: 0, type: ShipType.TRANSPORT })
    const positions = [
      { name: "East", x: 1, y: 0 },
      { name: "North", x: 0, y: 1 },
    ]
    const stars = positions.map(createStarStub)
    const planets = positions.map(createPlanetStub)
    const gameState = createGameStateStub({ stars, planets, players: [createPlayerStub({ id: ship.ownerPlayerId })], ships: [ship] })
    // Act
    const reports = computeFogOfWarUpdates(gameState, [])
    // Assert
    expect(reports).toMatchObject([
      {
        playerId: ship.ownerPlayerId,
        starObservations: stars.map((star) => ({ starId: star.id, name: star.name, visibleAtObservation: true })),
        planetObservations: planets.map((planet) => ({ planetId: planet.id, name: planet.name, visibleAtObservation: true })),
        visibleShipIds: [ship.id],
      },
    ])
  })

  it("FOW-0003 Each observation's `observedTurn` equals the turn number of the supplied game state.", () => {
    // Arrange
    const ship = createShipStub({ x: 10, y: 0, type: ShipType.TRANSPORT })
    const positions = [
      { name: "Origin", x: 0, y: 0 },
      { name: "Destination", x: 10, y: 0 },
    ]
    const stars = positions.map(createStarStub)
    const planets = positions.map(createPlanetStub)
    const turn = TurnNumber.create(14)
    const gameState = createGameStateStub({
      stars,
      planets,
      turn,
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      ships: [ship],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const reports = computeFogOfWarUpdates(gameState, movements)
    // Assert
    expect(reports).toMatchObject([
      {
        playerId: ship.ownerPlayerId,
        starObservations: stars.map((star) => ({ starId: star.id, name: star.name, observedTurn: turn })),
        planetObservations: planets.map((planet) => ({ planetId: planet.id, name: planet.name, observedTurn: turn })),
        visibleShipIds: [ship.id],
      },
    ])
  })

  it("FOW-SCAN-0004 An owned planet provides scan coverage wherever the distance from its center is less than or equal to its scan range.", () => {
    // Arrange
    const playerId = PlayerId.create()
    const planet = createPlanetStub({ name: "Scan source", ownerPlayerId: playerId, x: 6, y: 8 })
    const range = PlanetRules.scanRange(playerId, planet)
    const inRange = [
      { name: "At range", x: planet.x, y: planet.y - range },
      { name: "Just inside range", x: planet.x, y: planet.y - range * (1 - Number.EPSILON) },
      { name: "Half range", x: planet.x + range / 2, y: planet.y },
      { name: "Inside diagonal", x: planet.x + 0.6 * range, y: planet.y + 0.6 * range },
    ]
    const outOfRange = [
      { name: "Just outside range", x: planet.x, y: planet.y - range * (1 + Number.EPSILON) },
      { name: "Beyond range", x: planet.x, y: planet.y + range + 0.0001 },
      { name: "Outside diagonal", x: planet.x + range, y: planet.y + range },
    ]
    const visibleStars = inRange.map(createStarStub)
    const visiblePlanets = [planet, ...inRange.map(createPlanetStub)]
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: playerId })],
      stars: [...visibleStars, ...outOfRange.map(createStarStub)],
      planets: [...visiblePlanets, ...outOfRange.map(createPlanetStub)],
    })
    // Act
    const reports = computeFogOfWarUpdates(gameState, [])
    // Assert
    expect(reports).toMatchObject([
      {
        playerId,
        starObservations: visibleStars.map((star) => ({ starId: star.id, name: star.name, visibleAtObservation: true })),
        planetObservations: visiblePlanets.map((planet) => ({ planetId: planet.id, name: planet.name, visibleAtObservation: true })),
        visibleShipIds: [],
      },
    ])
  })

  it("FOW-SCAN-0005 An owned ship provides scan coverage wherever the distance from its current position is less than or equal to its scan range.", () => {
    // Arrange
    const ship = createShipStub({ x: 6, y: 8, type: ShipType.SCOUT })
    const range = ShipRules.scanRange(ship.ownerPlayerId, ship)
    const inRange = [
      { name: "At range", x: ship.x - range, y: ship.y },
      { name: "Just inside range", x: ship.x - range * (1 - Number.EPSILON), y: ship.y },
      { name: "Half range", x: ship.x, y: ship.y + range / 2 },
      { name: "Inside diagonal", x: ship.x + 0.6 * range, y: ship.y + 0.6 * range },
    ]
    const outOfRange = [
      { name: "Just outside range", x: ship.x - range * (1 + Number.EPSILON), y: ship.y },
      { name: "Beyond range", x: ship.x + range + 0.0001, y: ship.y },
      { name: "Outside diagonal", x: ship.x + range, y: ship.y + range },
    ]
    const visibleStars = inRange.map(createStarStub)
    const visiblePlanets = inRange.map(createPlanetStub)
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      ships: [ship],
      stars: [...visibleStars, ...outOfRange.map(createStarStub)],
      planets: [...visiblePlanets, ...outOfRange.map(createPlanetStub)],
    })
    // Act
    const reports = computeFogOfWarUpdates(gameState, [])
    // Assert
    expect(reports).toMatchObject([
      {
        playerId: ship.ownerPlayerId,
        starObservations: visibleStars.map((star) => ({ starId: star.id, name: star.name, visibleAtObservation: true })),
        planetObservations: visiblePlanets.map((planet) => ({ planetId: planet.id, name: planet.name, visibleAtObservation: true })),
        visibleShipIds: [ship.id],
      },
    ])
  })

  it("FOW-SCAN-0006 A planet or ship the player does not own provides no scan coverage.", () => {
    // Arrange
    const viewer = PlayerId.create()
    const other = PlayerId.create()
    const ship = createShipStub({ ownerPlayerId: other, x: 10, y: 0 })
    const owned = createPlanetStub({ ownerPlayerId: other, x: 0, y: 0 })
    const unowned = createPlanetStub({ ownerPlayerId: null, x: 20, y: 0 })
    const atPlanet = createStarStub({ x: 0, y: 0 })
    const atShip = createStarStub({ x: 10, y: 0 })
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: viewer }), createPlayerStub({ id: other })],
      ships: [ship],
      planets: [owned, unowned],
      stars: [atPlanet, atShip, createStarStub({ x: 20, y: 0 })],
    })
    // Act
    const reports = computeFogOfWarUpdates(gameState, [])
    // Assert
    expect(reports).toMatchObject([
      { playerId: viewer, planetObservations: [], starObservations: [], visibleShipIds: [] },
      {
        playerId: other,
        planetObservations: [{ planetId: owned.id, visibleAtObservation: true }],
        starObservations: [
          { starId: atPlanet.id, visibleAtObservation: true },
          { starId: atShip.id, visibleAtObservation: true },
        ],
        visibleShipIds: [ship.id],
      },
    ])
  })

  it("FOW-SCAN-0007 A moving ship surveys a star or planet for its owner when the shortest distance to the traveled segment is at most the ship's scan range.", () => {
    // Arrange
    const scout = createShipStub({ x: 10, y: 20, type: ShipType.SCOUT })
    const transport = createShipStub({ x: 40, y: 40, type: ShipType.TRANSPORT, ownerPlayerId: scout.ownerPlayerId })
    const diagonal = createShipStub({ x: 70, y: 70, type: ShipType.SCOUT, ownerPlayerId: scout.ownerPlayerId })
    const diagonalTransport = createShipStub({ x: 50.75, y: 51, type: ShipType.TRANSPORT, ownerPlayerId: scout.ownerPlayerId })
    const pointOnTrip = { x: 50.3, y: 50.4 }
    const perpendicular = { x: 0.8, y: -0.6 }
    const range = ShipRules.scanRange(scout.ownerPlayerId, scout)
    const transportRange = ShipRules.scanRange(transport.ownerPlayerId, transport)
    const surveyed = [
      { name: "Scout start", x: 10, y: 10 - range },
      { name: "Scout midpoint", x: 10 + range, y: 15 },
      { name: "Scout end", x: 10, y: 20 + range },
      { name: "Inside scout survey", x: 10 - range / 2, y: 14 },
      { name: "Perpendicular to scout trip", x: 12, y: 15 },
      { name: "Transport midpoint", x: 35, y: 40 + transportRange },
      {
        name: "Diagonal transport survey boundary",
        x: pointOnTrip.x + perpendicular.x * transportRange,
        y: pointOnTrip.y + perpendicular.y * transportRange,
      },
      { name: "Diagonal trip midpoint", x: 65 + 0.6 * range, y: 65 - 0.6 * range },
    ]
    const outside = [
      { name: "Before scout start", x: 10, y: 10 - range - 0.0001 },
      { name: "Outside scout midpoint", x: 10 + range + 0.0001, y: 15 },
      { name: "Beyond scout end", x: 10, y: 20 + range + 0.0001 },
      { name: "Outside transport midpoint", x: 35, y: 40 + transportRange + 0.0001 },
      { name: "Perpendicular to transport trip", x: 35, y: 42 },
      {
        name: "Outside diagonal transport survey",
        x: pointOnTrip.x + perpendicular.x * (transportRange + 0.0001),
        y: pointOnTrip.y + perpendicular.y * (transportRange + 0.0001),
      },
    ]
    const surveyedStars = surveyed.map(createStarStub)
    const surveyedPlanets = surveyed.map(createPlanetStub)
    const rival = PlayerId.create()
    const gameState = createGameStateStub({
      stars: [...surveyedStars, ...outside.map(createStarStub)],
      planets: [...surveyedPlanets, ...outside.map(createPlanetStub)],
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
    const reports = computeFogOfWarUpdates(gameState, movements)
    // Assert
    expect(reports).toMatchObject([
      {
        playerId: scout.ownerPlayerId,
        starObservations: surveyedStars.map((star) => ({ starId: star.id, name: star.name, observedTurn: gameState.turn })),
        planetObservations: surveyedPlanets.map((planet) => ({ planetId: planet.id, name: planet.name, observedTurn: gameState.turn })),
      },
      { playerId: rival, starObservations: [], planetObservations: [] },
    ])
  })

  it("FOW-SCAN-0008 When multiple scan sources or surveys observe the same body, the player's Fog of War Update contains exactly one observation of that body.", () => {
    // Arrange
    const alice = createPlayerStub({ alias: "Alice" })
    const bob = createPlayerStub({ alias: "Bob" })
    const carol = createPlayerStub({ alias: "Carol" })
    const star = createStarStub({ name: "Central star", x: -0.5, y: -0.5 })
    const west = createPlanetStub({ name: "West", x: star.x - 0.25, y: star.y })
    const east = createPlanetStub({ name: "East", x: star.x + 0.25, y: star.y })
    const center = createPlanetStub({ name: "Center", x: star.x, y: star.y + 0.25 })

    // INTENT: Bob's parallel routes both survey the center, but each reaches only one outer planet. Carol surveys all three.
    const range = ShipRules.scanRange(bob.id, { ownerPlayerId: bob.id, type: ShipType.TRANSPORT })
    const destinationY = star.y + 2
    const travelers = [
      createShipStub({ ownerPlayerId: bob.id, type: ShipType.TRANSPORT, x: star.x - range, y: destinationY }),
      createShipStub({ ownerPlayerId: bob.id, type: ShipType.TRANSPORT, x: star.x + range, y: destinationY }),
      createShipStub({ ownerPlayerId: carol.id, type: ShipType.TRANSPORT, x: star.x, y: destinationY }),
    ]
    const gameState = createGameStateStub({
      stars: [star],
      planets: [west, center, east],
      players: [alice, bob, carol],
      ships: [
        createShipStub({ ownerPlayerId: alice.id, x: west.x, y: west.y }),
        createShipStub({ ownerPlayerId: alice.id, x: east.x, y: east.y }),
        ...travelers,
      ],
    })
    const movements = travelers.map((ship) => ({ shipId: ship.id, from: { x: ship.x, y: star.y }, to: ship }))
    // Act
    const reports = computeFogOfWarUpdates(gameState, movements)
    // Assert
    const surveyedStars = [{ starId: star.id, visibleAtObservation: false }]
    const surveyedPlanets = [west, center, east].map((planet) => ({ planetId: planet.id, name: planet.name, visibleAtObservation: false }))
    expect(reports).toMatchObject([
      {
        playerId: alice.id,
        starObservations: [{ starId: star.id, visibleAtObservation: true }],
        planetObservations: [west, center, east].map((planet) => ({ planetId: planet.id, name: planet.name, visibleAtObservation: true })),
      },
      { playerId: bob.id, starObservations: surveyedStars, planetObservations: surveyedPlanets },
      { playerId: carol.id, starObservations: surveyedStars, planetObservations: surveyedPlanets },
    ])
  })

  it("FOW-SCAN-0009 An observation of a surveyed body outside the player's vision has `visibleAtObservation` set to `false`.", () => {
    // Arrange
    const ship = createShipStub({ x: 8, y: 8 })
    const onPath = { x: 4, y: 4 }
    const offPath = { x: 0, y: 6 }
    const star = createStarStub(onPath)
    const planet = createPlanetStub(onPath)
    const gameState = createGameStateStub({
      stars: [star, createStarStub(offPath)],
      planets: [planet, createPlanetStub(offPath)],
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      ships: [ship],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const reports = computeFogOfWarUpdates(gameState, movements)
    // Assert
    expect(reports).toMatchObject([
      {
        playerId: ship.ownerPlayerId,
        starObservations: [{ starId: star.id, visibleAtObservation: false }],
        planetObservations: [{ planetId: planet.id, visibleAtObservation: false }],
        visibleShipIds: [ship.id],
      },
    ])
  })

  it("FOW-SCAN-0010 An observation of a surveyed body in the player's vision has `visibleAtObservation` set to `true`.", () => {
    // Arrange
    const ship = createShipStub({ x: 10, y: 0, type: ShipType.TRANSPORT })
    const second = createShipStub({ ownerPlayerId: ship.ownerPlayerId, x: 4, y: 0, type: ShipType.TRANSPORT })
    const positions = [
      { name: "Along route", x: 4, y: 0 },
      { name: "Destination", x: 10, y: 0 },
    ]
    const stars = positions.map(createStarStub)
    const planets = positions.map(createPlanetStub)
    const gameState = createGameStateStub({
      stars,
      planets,
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      ships: [ship, second],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const reports = computeFogOfWarUpdates(gameState, movements)
    // Assert
    expect(reports).toMatchObject([
      {
        playerId: ship.ownerPlayerId,
        starObservations: stars.map((star) => ({ starId: star.id, name: star.name, visibleAtObservation: true })),
        planetObservations: planets.map((planet) => ({ planetId: planet.id, name: planet.name, visibleAtObservation: true })),
        visibleShipIds: [ship.id, second.id],
      },
    ])
  })

  it("FOW-SCAN-0011 Each player's Fog of War Update contains exactly one observation marked visible for each star and planet in their vision, including their own planets.", () => {
    // Arrange
    const alice = createPlayerStub({ alias: "Alice" })
    const bob = createPlayerStub({ alias: "Bob" })
    const first = createPlanetStub({ name: "Alice's home", ownerPlayerId: alice.id, x: 1, y: 0 })
    const second = createPlanetStub({ name: "Bob's home", ownerPlayerId: bob.id, x: 2, y: 0 })
    const star = createStarStub({ x: 0, y: 0 })
    const gameState = createGameStateStub({
      players: [alice, bob],
      planets: [first, second],
      stars: [star],
    })
    // Act
    const reports = computeFogOfWarUpdates(gameState, [])
    // Assert
    const starObservations = [{ starId: star.id, visibleAtObservation: true }]
    const planetObservations = [
      { planetId: first.id, ownerPlayerId: alice.id, visibleAtObservation: true },
      { planetId: second.id, ownerPlayerId: bob.id, visibleAtObservation: true },
    ]
    expect(reports).toMatchObject([
      { playerId: alice.id, starObservations, planetObservations, visibleShipIds: [] },
      { playerId: bob.id, starObservations, planetObservations, visibleShipIds: [] },
    ])
  })

  it("FOW-PLNT-0012 Each planet observation contains the planet's name, preset, owner, biome, exact area, metal production, remaining metal deposit and complete building list from the supplied game state.", () => {
    // Arrange
    const ship = createShipStub({ x: 10 })
    const owner = createPlayerStub()
    const planet = createPlanetStub({
      ownerPlayerId: owner.id,
      x: 0,
      y: 0,
      name: "Rhea",
      preset: PlanetPreset.MARS,
      biome: PlanetBiome.METALLIC,
      area: 5,
      metalProduction: 3,
      metalDeposit: 19,
    })
    const visible = createPlanetStub({ name: "Visible planet", x: 10, area: 4 })
    const undeveloped = createPlanetStub({ name: "Undeveloped planet", x: 5 })
    const mine = createBuildingStub({ planetId: planet.id, area: 4, type: BuildingType.MINE })
    const command = createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })
    const other = createBuildingStub({ planetId: visible.id, area: 2, type: BuildingType.SHIPYARD })
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: ship.ownerPlayerId }), owner],
      ships: [ship],
      planets: [planet, visible, undeveloped],
      buildings: [mine, other, command],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const reports = computeFogOfWarUpdates(gameState, movements)
    // Assert
    const rhea = {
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
      buildings: [mine, command],
    }
    expect(reports).toStrictEqual([
      {
        playerId: ship.ownerPlayerId,
        starObservations: [],
        planetObservations: [
          rhea,
          {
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
          },
          {
            planetId: undeveloped.id,
            observedTurn: gameState.turn,
            visibleAtObservation: false,
            name: undeveloped.name,
            preset: undeveloped.preset,
            ownerPlayerId: null,
            biome: undeveloped.biome,
            area: undeveloped.area,
            metalProduction: undeveloped.metalProduction,
            metalDeposit: undeveloped.metalDeposit,
            buildings: [],
          },
        ],
        visibleShipIds: [ship.id],
      },
      {
        playerId: owner.id,
        starObservations: [],
        planetObservations: [{ ...rhea, visibleAtObservation: true }],
        visibleShipIds: [],
      },
    ])
  })

  it("FOW-SHIP-0013 Each player's Fog of War Update contains exactly the IDs of ships within their scan coverage, including their own ships, without duplicates.", () => {
    // Arrange
    const ship = createShipStub({ x: 10, y: 0, type: ShipType.SCOUT })
    const alice = ship.ownerPlayerId
    const bob = PlayerId.create()
    const range = ShipRules.scanRange(alice, ship)
    const planet = createPlanetStub({ ownerPlayerId: alice, x: 9, y: 0 })
    const planetRange = PlanetRules.scanRange(alice, planet)
    const planetOnly = createShipStub({ ownerPlayerId: bob, x: planet.x, y: planetRange })
    const overlap = createShipStub({ ownerPlayerId: bob, x: 10, y: 0 })
    const edge = createShipStub({ ownerPlayerId: bob, x: 10 + range, y: 0 })
    const beyond = createShipStub({ ownerPlayerId: bob, x: 10 + range + 0.0001, y: 0 })
    const alongRoute = createShipStub({ ownerPlayerId: bob, x: 2, y: 0 })
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: alice }), createPlayerStub({ id: bob })],
      planets: [planet],
      ships: [ship, overlap, edge, beyond, alongRoute, planetOnly],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const reports = computeFogOfWarUpdates(gameState, movements)
    // Assert
    expect(reports).toMatchObject([
      { playerId: alice, visibleShipIds: [ship.id, overlap.id, edge.id, planetOnly.id] },
      { playerId: bob, visibleShipIds: [ship.id, overlap.id, edge.id, beyond.id, alongRoute.id, planetOnly.id] },
    ])
  })

  it("FOW-STAR-0014 Each star observation contains the star's name and preset from the supplied game state.", () => {
    // Arrange
    const ship = createShipStub({ x: 10 })
    const sun = createStarStub({ x: 0, y: 0, name: "Sun", preset: StarPreset.SOL })
    const other = createStarStub({ name: "Rigel", preset: StarPreset.NONE, x: 10 })
    const gameState = createGameStateStub({
      players: [createPlayerStub({ id: ship.ownerPlayerId })],
      stars: [sun, other],
      ships: [ship],
    })
    const movements = [{ shipId: ship.id, from: { x: 0, y: 0 }, to: ship }]
    // Act
    const reports = computeFogOfWarUpdates(gameState, movements)
    // Assert
    expect(reports).toStrictEqual([
      {
        playerId: ship.ownerPlayerId,
        starObservations: [
          { starId: sun.id, name: "Sun", preset: StarPreset.SOL, observedTurn: gameState.turn, visibleAtObservation: false },
          { starId: other.id, name: "Rigel", preset: StarPreset.NONE, observedTurn: gameState.turn, visibleAtObservation: true },
        ],
        planetObservations: [],
        visibleShipIds: [ship.id],
      },
    ])
  })
})
