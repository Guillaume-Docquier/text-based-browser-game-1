import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { tripPosition } from "#shared/domain/world/ships/travel.ts"
import { SUN_ID } from "#shared/domain/world/Sol.ts"
import type { Star } from "#shared/domain/world/stars/Star.ts"

export type PlanetFacts = Pick<Planet, "ownerPlayerId" | "biome" | "size" | "area" | "metalProduction" | "remainingMetalDeposit">
type Point = Readonly<{ x: number; y: number }>
type LocatedShip = Pick<Ship, "id" | "ownerPlayerId" | "planetId" | "starId" | "trip"> & { position: Point }
type Source = Point & { radius: number }
export const PLANET_SCAN_RADIUS = 3
export const SHIP_SCAN_RADIUS = 1.5

export function locateShips<S extends Pick<Ship, "id" | "ownerPlayerId" | "planetId" | "starId" | "trip">>(
  ships: readonly S[],
  planets: ReadonlyArray<Pick<Planet, "id" | "x" | "y">>,
  stars: ReadonlyArray<Pick<Star, "id" | "x" | "y">>,
): Array<S & { position: Point }> {
  const planetPositions = new Map(planets.map((p) => [p.id, p]))
  const starPositions = new Map(stars.map((s) => [s.id, s]))
  return ships.map((ship) => {
    const position =
      ship.trip !== null
        ? tripPosition(ship.trip)
        : ship.starId !== null
          ? starPositions.get(ship.starId)
          : ship.planetId !== null
            ? planetPositions.get(ship.planetId)
            : undefined
    if (position === undefined) {
      throw new Error("Ship station is missing")
    }
    return { ...ship, position: { x: position.x, y: position.y } }
  })
}
export function scanSources(
  playerId: PlayerId,
  planets: ReadonlyArray<Pick<Planet, "ownerPlayerId" | "x" | "y">>,
  ships: readonly LocatedShip[],
): Source[] {
  return [
    ...planets.filter((p) => p.ownerPlayerId === playerId).map((p) => ({ x: p.x, y: p.y, radius: PLANET_SCAN_RADIUS })),
    ...ships.filter((s) => s.ownerPlayerId === playerId).map((s) => ({ ...s.position, radius: SHIP_SCAN_RADIUS })),
  ]
}
// CONSTRAINT: Every finite binary64 coordinate is an integer multiple of 2^-1074.
function binaryUnits(value: number): bigint {
  const bits = new DataView(new ArrayBuffer(8))
  bits.setFloat64(0, Math.abs(value))
  const magnitude = bits.getBigUint64(0)
  const hiddenBit = 1n << 52n
  const exponent = magnitude >> 52n
  const fraction = magnitude & (hiddenBit - 1n)
  const units = exponent === 0n ? fraction : (hiddenBit + fraction) << (exponent - 1n)
  return value < 0 ? -units : units
}
function squaredDistanceWithin(dx: bigint, dy: bigint, squaredRadius: bigint): boolean {
  return dx * dx + dy * dy <= squaredRadius
}
export function inCurrentVision(point: Point, sources: readonly Source[]): boolean {
  return sources.some((source) => {
    if (Math.abs(source.x - point.x) > source.radius || Math.abs(source.y - point.y) > source.radius) {
      return false
    }
    return squaredDistanceWithin(
      binaryUnits(source.x) - binaryUnits(point.x),
      binaryUnits(source.y) - binaryUnits(point.y),
      binaryUnits(source.radius) ** 2n,
    )
  })
}
const squaredSurveyRadius = binaryUnits(SHIP_SCAN_RADIUS) ** 2n
function outsideSurveyAxis(point: number, start: number, end: number): boolean {
  return point < Math.min(start, end) - SHIP_SCAN_RADIUS || point > Math.max(start, end) + SHIP_SCAN_RADIUS
}

export function inSurveyRange(point: Point, start: Point, end: Point): boolean {
  if (outsideSurveyAxis(point.x, start.x, end.x) || outsideSurveyAxis(point.y, start.y, end.y)) {
    return false
  }

  // CONSTRAINT: At the inclusive edge a rounded distance can admit an outside point or reject a point on the boundary.
  const sx = binaryUnits(start.x),
    sy = binaryUnits(start.y)
  const dx = binaryUnits(end.x) - sx,
    dy = binaryUnits(end.y) - sy
  const px = binaryUnits(point.x) - sx,
    py = binaryUnits(point.y) - sy
  const projection = px * dx + py * dy
  if (projection <= 0n) {
    return squaredDistanceWithin(px, py, squaredSurveyRadius)
  }
  const lengthSquared = dx * dx + dy * dy
  if (projection >= lengthSquared) {
    return squaredDistanceWithin(px - dx, py - dy, squaredSurveyRadius)
  }
  const cross = px * dy - py * dx
  return cross * cross <= squaredSurveyRadius * lengthSquared
}
export function canSeeShip(ship: LocatedShip, sources: readonly Source[]): boolean {
  return ship.starId === SUN_ID || inCurrentVision(ship.position, sources)
}
