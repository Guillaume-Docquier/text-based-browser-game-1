import type { StarSystem } from "@api-types"
import { Distance, UnitOfDistance, type XY } from "@guillaume-docquier/tools-ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import type { ShipTrip, StationedShip, Stations } from "../ships/stationedShips.ts"
import { starStyle } from "./starStyle.ts"
import type { ViewBounds } from "./useMapPanZoom.ts"

export const GALAXY_UNITS_PER_LY = 10
export const SYSTEM_CENTER = 500
const UNITS_PER_AU = 18
export const PAN_RADIUS = 75 * UNITS_PER_AU
const LY_PER_AU = Distance.in(Distance.create(1, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS)
const SYSTEM_RADIUS = 75 * LY_PER_AU

export type MapFocus = { point: XY; shipId?: ShipId }
export type Marker = {
  entry: StationedShip
  position: XY
  angle?: number
  location?: string
  transit?: { origin: string; destination: string }
}
export type Segment = { from: XY; to: XY }
export type Route = { entry: StationedShip; completed?: Segment; remaining?: Segment }
export type MapShips = { markers: Marker[]; routes: Route[] }

export function systemPosition(star: XY, point: XY): XY {
  return {
    x: SYSTEM_CENTER + ((point.x - star.x) * UNITS_PER_AU) / LY_PER_AU,
    y: SYSTEM_CENTER + ((point.y - star.y) * UNITS_PER_AU) / LY_PER_AU,
  }
}

export function insideSystem(star: XY, point: XY): boolean {
  const precision = Number.EPSILON * Math.max(1, Math.abs(star.x), Math.abs(star.y))
  return distanceBetween(star, point) <= SYSTEM_RADIUS + precision
}

function distanceBetween(from: XY, to: XY): number {
  return Math.hypot(to.x - from.x, to.y - from.y)
}

function direction(from: XY, to: XY): number {
  return Math.atan2(to.y - from.y, to.x - from.x)
}

function beside(point: XY, angle: number, distance: number): XY {
  return { x: point.x + distance * Math.cos(angle), y: point.y + distance * Math.sin(angle) }
}

export function systemShips(
  system: StarSystem,
  stations: Stations,
  size: number,
  bodies: ReadonlyArray<XY & { radius: number; name: string; coordinates: string; ships: StationedShip[] | undefined }>,
): MapShips {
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

export function galaxyPosition({ x, y }: XY): XY {
  return { x: x * GALAXY_UNITS_PER_LY, y: y * GALAXY_UNITS_PER_LY }
}

function galaxyMarkerOffset({ entry, origin }: ShipTrip, size: number): number {
  if (entry.departure === undefined) {
    return 4 + size * 0.7
  }
  const { radius } = starStyle(origin.star)
  const radiusWithStroke = radius + radius / 2
  return radiusWithStroke + size * 0.55
}

function galaxyMarker(trip: ShipTrip, from: XY, to: XY, offset: number): Marker {
  const { entry, origin, destination } = trip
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

export function galaxyShips(stations: Stations, size: number): MapShips {
  const markers: Marker[] = []
  const routes: Route[] = []
  for (const trip of [...stations.flights, ...stations.departures]) {
    const { entry, origin, destination } = trip
    if (entry.departure?.state === "draft") {
      continue
    }
    const from = galaxyPosition(origin.star)
    const to = galaxyPosition(destination.star)
    const offset = galaxyMarkerOffset(trip, size)
    const marker = galaxyMarker(trip, from, to, offset)
    markers.push(marker)
    const length = distanceBetween(from, to)
    if (origin.star.id === destination.star.id || (entry.departure !== undefined && length <= offset)) {
      continue
    }
    if (entry.departure !== undefined) {
      routes.push({ entry, remaining: { from: marker.position, to } })
      continue
    }
    const split = beside(from, direction(from, to), Math.min(length, distanceBetween(from, marker.position)))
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
  const at = (t: number): XY => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
  return { from: at(start), to: at(end) }
}
