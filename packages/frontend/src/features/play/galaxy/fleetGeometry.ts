import type { StarSystem } from "@api-types"
import { Distance, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import { distanceInLy, type Position } from "shared/game-rules/ships/shipTravel.ts"
import type { Fleet, StationedShip, Stations } from "../ships/stationedShips.ts"
import type { ViewBounds } from "./useMapPanZoom.ts"

export const GALAXY_UNITS_PER_LY = 10
export const SYSTEM_CENTER = 500
const UNITS_PER_AU = 18
export const PAN_RADIUS = 75 * UNITS_PER_AU
const LY_PER_AU = Distance.in(Distance.create(1, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS)
const SYSTEM_RADIUS = 75 * LY_PER_AU

export type Marker = {
  entry: StationedShip
  position: Position
  angle?: number
  location?: string
  transit?: { origin: string; destination: string }
}
export type Segment = { from: Position; to: Position }
export type Route = { entry: StationedShip; completed?: Segment; remaining?: Segment }
export type MapFleets = { markers: Marker[]; routes: Route[] }

export function systemPosition(star: Position, point: Position): Position {
  return {
    x: SYSTEM_CENTER + ((point.x - star.x) * UNITS_PER_AU) / LY_PER_AU,
    y: SYSTEM_CENTER + ((point.y - star.y) * UNITS_PER_AU) / LY_PER_AU,
  }
}

function insideSystem(star: Position, point: Position): boolean {
  const precision = Number.EPSILON * Math.max(1, Math.abs(star.x), Math.abs(star.y))
  return distanceInLy(star, point) <= SYSTEM_RADIUS + precision
}

function direction(from: Position, to: Position): number {
  return Math.atan2(to.y - from.y, to.x - from.x)
}

function beside(point: Position, angle: number, distance: number): Position {
  return { x: point.x + distance * Math.cos(angle), y: point.y + distance * Math.sin(angle) }
}

export function systemFleets(
  system: StarSystem,
  stations: Stations,
  size: number,
  bodies: ReadonlyArray<Position & { radius: number; name: string; coordinates: string; ships: StationedShip[] | undefined }>,
): MapFleets {
  const markers: Marker[] = []
  const routes: Route[] = []
  for (const body of bodies) {
    const ships = body.ships ?? []
    const location = `${body.name} (${body.coordinates
      .split(":")
      .map((part) => part.padStart(2, "0"))
      .join(":")})`
    for (const [index, entry] of ships.entries()) {
      if (entry.departure === undefined) {
        markers.push({
          entry,
          location,
          position: { x: body.x + (index - (ships.length - 1) / 2) * size, y: body.y - body.radius - size * 0.6 },
        })
        continue
      }
      const to = systemPosition(system.star, entry.departure.destination.body)
      const angle = direction(body, to)
      const position = beside(body, angle, body.radius + size * 0.65)
      markers.push({ entry, position, angle, location })
      routes.push({ entry, remaining: { from: position, to } })
    }
  }
  for (const { entry, origin, destination } of stations.flights) {
    const from = systemPosition(system.star, origin.body)
    const to = systemPosition(system.star, destination.body)
    const position = systemPosition(system.star, entry.ship)
    routes.push({ entry, completed: { from, to: position }, remaining: { from: position, to } })
    if (insideSystem(system.star, entry.ship)) {
      markers.push({ entry, position, angle: direction(from, to), transit: { origin: origin.label, destination: destination.label } })
    }
  }
  return { markers, routes }
}

function galaxyPosition({ x, y }: Position): Position {
  return { x: x * GALAXY_UNITS_PER_LY, y: y * GALAXY_UNITS_PER_LY }
}

function galaxyMarker(fleet: Fleet, from: Position, to: Position, offset: number): Marker {
  const { entry, origin, destination } = fleet
  const same = origin.star.id === destination.star.id
  const angle = same ? 0 : direction(from, to)
  const details =
    entry.departure !== undefined ? { location: origin.label } : { transit: { origin: origin.label, destination: destination.label } }
  if (same || insideSystem(destination.star, entry.ship)) {
    return { entry, angle, position: beside(to, angle, -offset), ...details }
  }
  if (entry.departure !== undefined || insideSystem(origin.star, entry.ship)) {
    return { entry, angle, position: beside(from, angle, offset), ...details }
  }
  return { entry, angle, position: galaxyPosition(entry.ship), ...details }
}

export function galaxyFleets(stations: Stations, size: number): MapFleets {
  const markers: Marker[] = []
  const routes: Route[] = []
  for (const fleet of [...stations.flights, ...stations.departures]) {
    const { entry, origin, destination } = fleet
    if (entry.departure?.state === "draft") {
      continue
    }
    const from = galaxyPosition(origin.star)
    const to = galaxyPosition(destination.star)
    const marker = galaxyMarker(fleet, from, to, 4 + size * 0.7)
    markers.push(marker)
    if (origin.star.id === destination.star.id) {
      continue
    }
    if (entry.departure !== undefined) {
      routes.push({ entry, remaining: { from, to } })
      continue
    }
    const length = distanceInLy(from, to)
    const split = beside(from, direction(from, to), Math.min(length, distanceInLy(from, marker.position)))
    routes.push({ entry, completed: { from, to: split }, remaining: { from: split, to } })
  }
  return { markers, routes }
}

// INTENT: Clip before rendering. An interstellar dashed line can span millions of pixels at system zoom.
export function clipSegment({ from, to }: Segment, bounds: ViewBounds): Segment | undefined {
  let start = 0
  let end = 1
  for (const [origin, delta, min, max] of [
    [from.x, to.x - from.x, bounds.left, bounds.right],
    [from.y, to.y - from.y, bounds.top, bounds.bottom],
  ] as const) {
    if (delta === 0) {
      if (origin < min || origin > max) {
        return undefined
      }
      continue
    }
    const a = (min - origin) / delta
    const b = (max - origin) / delta
    start = Math.max(start, Math.min(a, b))
    end = Math.min(end, Math.max(a, b))
  }
  if (start >= end) {
    return undefined
  }
  const at = (t: number): Position => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
  return { from: at(start), to: at(end) }
}
