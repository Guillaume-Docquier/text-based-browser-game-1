import assert from "node:assert/strict"
import { Range, type Rng, type XY } from "@guillaume-docquier/tools-ts"
import { v5 } from "uuid"
import { createGameStateStub } from "#shared/domain/games/GameState.stub.ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { PLAYER_COLOR_PRIORITY } from "#shared/domain/players/PlayerColor.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import type { ShipMovement } from "#shared/fog-of-war/computeFogOfWarUpdates.ts"
import { createGalaxy } from "#shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "#shared/galaxy-creation/GalaxyCreationSettings.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"

export const scenarios = [
  { name: "Early game", owned: 20, ships: 20, moving: 20 },
  { name: "Late game", owned: 200, ships: 500, moving: 300 },
  { name: "Stress test", owned: 1000, ships: 5000, moving: 3000 },
] as const

type Scenario = (typeof scenarios)[number]
export type BenchmarkCase = {
  seed: number
  scenario: Scenario
  state: GameState
  movements: ShipMovement[]
}

const players = PLAYER_COLOR_PRIORITY.map((color, i) =>
  createPlayerStub({
    id: v5("benchmark-player-" + i, v5.URL),
    alias: "Player " + (i + 1),
    color,
  }),
)

export function createBenchmarkScenarios(): BenchmarkCase[][] {
  assert.equal(players.length, 16)
  return [1234, 2345, 3456, 4567, 5678].map(createScenariosForSeed)
}

function createScenariosForSeed(seed: number): BenchmarkCase[] {
  const rng = createSeededRng(seed)
  const { systems } = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: players.map((p) => p.id), rng })
  const stars = systems.map((s) => s.star)
  const expand = colonyExpansion(systems.flatMap((s) => s.planets))

  return scenarios.map((scenario) => {
    const planets = expand(scenario.owned)
    const buildings = planets.flatMap((p) =>
      p.ownerPlayerId === null
        ? []
        : [
            createBuildingStub({ id: v5("command-" + p.id, v5.URL), planetId: p.id, area: 1, type: BuildingType.COMMAND_CENTER }),
            createBuildingStub({ id: v5("trade-" + p.id, v5.URL), planetId: p.id, area: 2, type: BuildingType.TRADE_CENTER }),
          ],
    )
    const { ships, movements } = createFleet(rng, planets, scenario)
    const state = createGameStateStub({ turn: 100, stars, planets, ships, players, buildings })
    assert.equal(buildings.length, 2 * scenario.owned)
    assert.equal(ships.length, scenario.ships)
    assert.equal(movements.length, scenario.moving)
    assert.equal(new Set(movements.map((m) => m.shipId)).size, scenario.moving)
    assert.ok(movements.every((m) => m.from.x !== m.to.x || m.from.y !== m.to.y))
    return { seed, scenario, state, movements }
  })
}

function distance(a: XY, b: XY): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

// INTENT: Players take turns claiming the nearest available planet to their home. Each scenario keeps the previous colonies.
function colonyExpansion(planets: Planet[]): (count: number) => Planet[] {
  const unclaimed = planets.filter((p) => p.ownerPlayerId === null)
  const homes = players.map((player) => {
    const home = planets.find((p) => p.ownerPlayerId === player.id)
    assert.ok(home !== undefined)
    return home
  })
  const owners = new Map(homes.map((home) => [home.id, home.ownerPlayerId]))
  const candidates = homes.map((home) => unclaimed.toSorted((a, b) => distance(a, home) - distance(b, home)))
  return (count) => {
    while (owners.size < count) {
      const index = owners.size % players.length
      const player = players[index]
      const planet = candidates[index]?.find((p) => !owners.has(p.id))
      assert.ok(player !== undefined && planet !== undefined)
      owners.set(planet.id, player.id)
    }
    return planets.map((p) => ({ ...p, ownerPlayerId: owners.get(p.id) ?? null }))
  }
}

function pick<T>(rng: Rng, items: readonly T[]): T {
  const item = items[rng.int(Range.integer({ min: 0, max: items.length - 1 }))]
  assert.ok(item !== undefined)
  return item
}

function createFleet(rng: Rng, planets: Planet[], scenario: Scenario): { ships: Ship[]; movements: ShipMovement[] } {
  const colonies = Map.groupBy(planets, (planet) => planet.ownerPlayerId)
  const movements: ShipMovement[] = []
  const ships: Ship[] = []
  const early = scenario.name === "Early game"
  for (let i = 0; i < scenario.ships; i++) {
    const player = players[i % players.length]
    assert.ok(player !== undefined)
    const start = pick(rng, colonies.get(player.id) ?? [])
    const ship = createShipStub({
      id: v5("benchmark-ship-" + i, v5.URL),
      type: early ? ShipType.TRANSPORT : pick(rng, Object.values(ShipType)),
      ownerPlayerId: player.id,
      x: start.x,
      y: start.y,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: start.id }) }),
    })
    if (i >= scenario.moving) {
      ships.push(ship)
      continue
    }
    const trip = moveShip({ rng, ship, start, planets, early })
    ships.push(trip.ship)
    movements.push(trip.movement)
  }
  return { ships, movements }
}

function moveShip({
  rng,
  ship,
  start,
  planets,
  early,
}: {
  rng: Rng
  ship: Ship
  start: Planet
  planets: readonly Planet[]
  early: boolean
}): { ship: Ship; movement: ShipMovement } {
  let end = pick(rng, planets)
  while (distance(start, end) < 0.01) {
    end = pick(rng, planets)
  }
  const length = distance(start, end)
  const speed = ShipRules.shipSpeed(ship, [])
  const turnsRequired = ShipRules.tripTurns({ distance: length, speed })
  const step = early ? 1 : rng.int(Range.integer({ min: 1, max: turnsRequired }))
  const at = (turn: number): XY => {
    const ratio = Math.min(1, (turn * speed) / length)
    return { x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio }
  }
  const destination = BodyRef.planet({ planetId: end.id })
  const navigation =
    step === turnsRequired
      ? NavigationState.stationed({ at: destination })
      : NavigationState.inTransit({
          departureSpeed: speed,
          origin: BodyRef.planet({ planetId: start.id }),
          destination,
          turnsTraveled: step,
          turnsRequired,
        })
  const to = at(step)
  return { ship: { ...ship, ...to, navigation }, movement: { shipId: ship.id, from: at(step - 1), to } }
}
