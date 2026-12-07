import { z } from "zod"

export const SPEED_SCALE = 1
export const BodyRefSchema = z.object({ kind: z.enum(["star", "planet"]), id: z.string().min(1) })
export type BodyRef = z.infer<typeof BodyRefSchema>
export function bodyRef({ kind, id }: BodyRef): BodyRef {
  return { kind, id }
}
export const TravelBodySchema = BodyRefSchema.extend({ name: z.string(), coordinates: z.string(), x: z.number(), y: z.number() })
export type TravelBody = z.infer<typeof TravelBodySchema>
export const TravelRouteSchema = z.object({
  origin: TravelBodySchema,
  destination: TravelBodySchema,
  distance: z.number().nonnegative(),
  speed: z.number().positive(),
  turns: z.int().nonnegative(),
  cost: z.number().nonnegative(),
})
export type TravelRoute = z.infer<typeof TravelRouteSchema>
export const TripSchema = z.object({ route: TravelRouteSchema, completedTurns: z.int().positive() })
export type Trip = z.infer<typeof TripSchema>
export const MoveOrderSchema = z.object({ id: z.uuid(), route: TravelRouteSchema })
export type MoveOrder = z.infer<typeof MoveOrderSchema>

export function departureSpeed(thrust: number, emptyMass: number, cargoMasses: readonly number[]): number {
  const totalMass = cargoMasses.reduce((mass, item) => mass + item, emptyMass)
  return SPEED_SCALE * Math.sqrt(thrust / totalMass)
}

type ShipDrive = { thrust: number; emptyMass: number; cargoSize: number }
export function shipDepartureSpeed(ship: ShipDrive, cargoMasses: readonly number[]): number {
  if (cargoMasses.length > ship.cargoSize) {
    throw new RangeError("Ship cargo exceeds its slot capacity")
  }
  return departureSpeed(ship.thrust, ship.emptyMass, cargoMasses)
}

export function quoteTravel(origin: TravelBody, destination: TravelBody, ship: ShipDrive, cargoMasses: readonly number[]): TravelRoute {
  const distance = Math.hypot(destination.x - origin.x, destination.y - origin.y)
  const speed = shipDepartureSpeed(ship, cargoMasses)
  return { origin, destination, distance, speed, turns: Math.ceil(distance / speed), cost: distance }
}

export function traveledDistance(route: TravelRoute, completedTurns: number): number {
  return completedTurns >= route.turns ? route.distance : Math.min(route.distance, completedTurns * route.speed)
}

export function tripPosition({ route, completedTurns }: Trip): { x: number; y: number } {
  const fraction = traveledDistance(route, completedTurns) / route.distance
  return {
    x: route.origin.x + (route.destination.x - route.origin.x) * fraction,
    y: route.origin.y + (route.destination.y - route.origin.y) * fraction,
  }
}

export function tripProgress(trip: Trip): {
  position: { x: number; y: number }
  traveled: number
  remainingDistance: number
  remainingTurns: number
} {
  const traveled = traveledDistance(trip.route, trip.completedTurns)
  return {
    position: tripPosition(trip),
    traveled,
    remainingDistance: trip.route.distance - traveled,
    remainingTurns: trip.route.turns - trip.completedTurns,
  }
}

export type TravelSegment = {
  start: { x: number; y: number }
  end: { x: number; y: number }
  station: BodyRef | null
  trip: Trip | null
  segmentDistance: number
}

export function travelSegment(route: TravelRoute, completedTurns: number): TravelSegment {
  const next = completedTurns + 1
  const arrived = next >= route.turns
  const start = completedTurns === 0 ? route.origin : tripPosition({ route, completedTurns })
  const end = arrived ? route.destination : tripPosition({ route, completedTurns: next })
  const station = arrived ? bodyRef(route.destination) : null
  const trip = arrived ? null : { route, completedTurns: next }
  const segmentDistance = Math.hypot(end.x - start.x, end.y - start.y)
  return { start: { x: start.x, y: start.y }, end: { x: end.x, y: end.y }, station, trip, segmentDistance }
}
