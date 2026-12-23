import { Assert, type XY } from "@guillaume-docquier/tools-ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { PlanetObservation } from "#shared/domain/observations/PlanetObservation.ts"
import { StarObservation } from "#shared/domain/observations/StarObservation.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { PlanetRules } from "#shared/game-rules/planets/PlanetRules.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"

export type ShipMovement = Readonly<{
  shipId: ShipId
  from: XY
  to: XY
}>

export type PlayerFogOfWarUpdate = Readonly<{
  playerId: PlayerId
  starObservations: readonly StarObservation[]
  planetObservations: readonly PlanetObservation[]
  visibleShipIds: readonly ShipId[]
}>

export function computeFogOfWarUpdates(gameState: GameState, movements: readonly ShipMovement[]): readonly PlayerFogOfWarUpdate[] {
  const { players, stars, planets, ships } = gameState
  Assert.isTrue(players.length > 0)

  // INTENT: One bit per player lets overlapping sources mark a target once and share its immutable snapshot.
  const owners = new Map<PlayerId, number>()
  const updates = players.map(({ id }, i) => {
    owners.set(id, 1 << i)
    return {
      playerId: id,
      starObservations: new Array<StarObservation>(),
      planetObservations: new Array<PlanetObservation>(),
      visibleShipIds: new Array<ShipId>(),
    }
  })
  const grid = indexTargets(stars, planets, ships)
  scanPlanets(grid, owners, planets)
  scanShips(grid, owners, ships, movements)
  emitStars(
    gameState,
    grid,
    updates.map((u) => u.starObservations),
  )
  emitPlanets(
    gameState,
    grid,
    updates.map((u) => u.planetObservations),
  )
  const visibleShipIds = updates.map((u) => u.visibleShipIds)
  let i = grid.bodies
  for (const ship of ships) {
    distribute(visibleShipIds, grid.visible[i++] ?? 0, ship.id)
  }
  return updates
}

type Source = { mask: number; range: number }
type Owners = ReadonlyMap<PlayerId, number>

function scanPlanets(grid: Grid, owners: Owners, planets: GameState["planets"]): void {
  for (const planet of planets) {
    if (planet.ownerPlayerId === null) {
      continue
    }
    const mask = owners.get(planet.ownerPlayerId)
    Assert.isDefined(mask)
    scan(grid, planet, { mask, range: PlanetRules.scanRange(planet.ownerPlayerId, planet) })
  }
}

function scanShips(grid: Grid, owners: Owners, ships: GameState["ships"], movements: readonly ShipMovement[]): void {
  const sources = new Map<ShipId, Source>()
  for (const ship of ships) {
    const mask = owners.get(ship.ownerPlayerId)
    Assert.isDefined(mask)
    const source = { mask, range: ShipRules.scanRange(ship.ownerPlayerId, ship) }
    scan(grid, ship, source)
    if (movements.length !== 0) {
      sources.set(ship.id, source)
    }
  }
  if (movements.length > 0) {
    surveyMovements(grid, sources, movements)
  }
}

// INTENT: Finish all scans before surveys. A visible body always takes precedence over a flyby.
function surveyMovements(grid: Grid, sources: ReadonlyMap<ShipId, Source>, movements: readonly ShipMovement[]): void {
  excludeShipOnlyCells(grid)
  for (const movement of movements) {
    const source = sources.get(movement.shipId)
    Assert.isDefined(source)
    survey(grid, movement, source)
  }
}

function excludeShipOnlyCells({ heads, covered, bodies }: Grid): void {
  for (let i = 0; i < heads.length; ++i) {
    if ((heads[i] ?? -1) >= bodies) {
      covered[i] = -1
    }
  }
}

type Grid = {
  x: Float64Array
  y: Float64Array
  next: Int32Array
  heads: Int32Array
  width: number
  height: number
  scale: number
  originX: number
  originY: number
  bodies: number
  visible: Int32Array
  surveyed: Int32Array
  covered: Int32Array
}

function indexTargets(stars: readonly XY[], planets: readonly XY[], ships: readonly XY[]): Grid {
  const bodies = stars.length + planets.length
  const n = bodies + ships.length
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  let left = 0
  let top = 0
  let right = 0
  let bottom = 0
  let i = 0
  for (const group of [stars, planets, ships]) {
    for (const point of group) {
      x[i] = point.x
      y[i++] = point.y
      left = Math.min(left, point.x)
      top = Math.min(top, point.y)
      right = Math.max(right, point.x)
      bottom = Math.max(bottom, point.y)
    }
  }
  // INTENT: Use one-light-year cells and cap the grid dimensions for widely separated coordinates.
  const scale = 1 / Math.max(1, (right - left) / 128, (bottom - top) / 128)
  const originX = Math.floor(left * scale)
  const originY = Math.floor(top * scale)
  const width = Math.floor(right * scale) - originX + 1
  const height = Math.floor(bottom * scale) - originY + 1
  const heads = new Int32Array(width * height).fill(-1)
  const next = new Int32Array(n)
  const covered = new Int32Array(heads.length).fill(-1)
  // INTENT: Insert ships first so surveys can stop at the first ship in each cell.
  for (let j = n - 1; j >= 0; j--) {
    const cell = (Math.floor((y[j] ?? NaN) * scale) - originY) * width + Math.floor((x[j] ?? NaN) * scale) - originX
    next[j] = heads[cell] ?? -1
    heads[cell] = j
    covered[cell] = 0
  }
  return {
    x,
    y,
    next,
    heads,
    width,
    height,
    scale,
    originX,
    originY,
    bodies,
    visible: new Int32Array(n),
    surveyed: new Int32Array(bodies),
    covered,
  }
}

const ROUNDING_MARGIN = 8 * Number.EPSILON

type Bounds = Source & { x0: number; y0: number; x1: number; y1: number }
type Scan = Bounds & { inner: number; outer: number }
type Segment = Bounds & { dx: number; dy: number; lengthSquared: number; length: number }

function scan(grid: Grid, { x, y }: XY, { mask, range }: Source): void {
  const squared = range * range
  const circle = { mask, range, x0: x, y0: y, x1: x, y1: y, inner: squared * (1 - ROUNDING_MARGIN), outer: squared * (1 + ROUNDING_MARGIN) }
  cover(grid, circle, scanCell)
}

function survey(grid: Grid, { from, to }: ShipMovement, { mask, range }: Source): void {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const lengthSquared = dx * dx + dy * dy
  cover(
    grid,
    { mask, range, x0: from.x, y0: from.y, x1: to.x, y1: to.y, dx, dy, lengthSquared, length: Math.sqrt(lengthSquared) },
    surveyCell,
  )
}

function cover<T extends Bounds>(grid: Grid, shape: T, visit: (grid: Grid, cell: number, shape: T) => boolean): void {
  const { mask, range, x0, y0, x1, y1 } = shape
  Assert.isTrue(range > 0)
  const { width, height, scale, originX, originY, covered } = grid
  const r = range * (1 + ROUNDING_MARGIN)
  const left = Math.max(0, Math.floor((Math.min(x0, x1) - r) * scale) - originX)
  const top = Math.max(0, Math.floor((Math.min(y0, y1) - r) * scale) - originY)
  const right = Math.min(width - 1, Math.floor((Math.max(x0, x1) + r) * scale) - originX)
  const bottom = Math.min(height - 1, Math.floor((Math.max(y0, y1) + r) * scale) - originY)
  // INTENT: Skip a cell for this player only after every relevant target in it has been found.
  for (let row = top; row <= bottom; row++) {
    for (let cell = row * width + left; cell <= row * width + right; cell++) {
      const done = covered[cell] ?? 0
      if ((done & mask) === 0 && visit(grid, cell, shape)) {
        covered[cell] = done | mask
      }
    }
  }
}

function scanCell({ heads, next, x, y, visible }: Grid, cell: number, circle: Scan): boolean {
  const { mask, x0, y0 } = circle
  let complete = true
  for (let i = heads[cell] ?? -1; i >= 0; i = next[i] ?? -1) {
    const seen = visible[i] ?? 0
    if ((seen & mask) !== 0) {
      continue
    }
    const dx = (x[i] ?? NaN) - x0
    const dy = (y[i] ?? NaN) - y0
    const d2 = dx * dx + dy * dy
    // INTENT: Preserve Math.hypot's rounding for points on the scan boundary.
    if (d2 < circle.inner || (d2 <= circle.outer && Math.hypot(dx, dy) <= circle.range)) {
      visible[i] = seen | mask
    } else {
      complete = false
    }
  }
  return complete
}

function surveyCell({ heads, next, x, y, visible, surveyed, bodies }: Grid, cell: number, segment: Segment): boolean {
  const { mask } = segment
  let complete = true
  for (let i = heads[cell] ?? -1; i >= 0 && i < bodies; i = next[i] ?? -1) {
    const passed = surveyed[i] ?? 0
    if ((((visible[i] ?? 0) | passed) & mask) !== 0) {
      continue
    }
    if (distanceToSegment(x[i] ?? NaN, y[i] ?? NaN, segment) <= segment.range) {
      surveyed[i] = passed | mask
    } else {
      complete = false
    }
  }
  return complete
}

function distanceToSegment(x: number, y: number, { x0, y0, x1, y1, dx, dy, lengthSquared, length }: Segment): number {
  const ox = x - x0
  const oy = y - y0
  const projection = ox * dx + oy * dy
  if (projection <= 0) {
    return Math.hypot(ox, oy)
  }
  if (projection >= lengthSquared) {
    return Math.hypot(x - x1, y - y1)
  }
  return Math.abs(dx * oy - dy * ox) / length
}

function emitStars({ stars, turn }: GameState, { visible, surveyed }: Grid, lists: StarObservation[][]): void {
  let i = 0
  for (const star of stars) {
    const seen = visible[i] ?? 0
    const passed = surveyed[i++] ?? 0
    if (seen !== 0) {
      distribute(lists, seen, StarObservation.full({ star, observedTurn: turn, visibleAtObservation: true }))
    }
    if (passed !== 0) {
      distribute(lists, passed, StarObservation.full({ star, observedTurn: turn, visibleAtObservation: false }))
    }
  }
}

function emitPlanets(gameState: GameState, { visible, surveyed }: Grid, lists: PlanetObservation[][]): void {
  const byPlanet = Map.groupBy(gameState.buildings, (b) => b.planetId)
  let i = gameState.stars.length
  for (const planet of gameState.planets) {
    const seen = visible[i] ?? 0
    const passed = surveyed[i++] ?? 0
    if ((seen | passed) === 0) {
      continue
    }
    const buildings = byPlanet.get(planet.id) ?? []
    if (seen !== 0) {
      distribute(lists, seen, PlanetObservation.full({ planet, buildings, observedTurn: gameState.turn, visibleAtObservation: true }))
    }
    if (passed !== 0) {
      distribute(lists, passed, PlanetObservation.full({ planet, buildings, observedTurn: gameState.turn, visibleAtObservation: false }))
    }
  }
}

function distribute<T>(lists: T[][], mask: number, item: T): void {
  while (mask !== 0) {
    const player = 31 - Math.clz32(mask & -mask)
    const list = lists[player]
    Assert.isDefined(list)
    list.push(item)
    mask &= mask - 1
  }
}
