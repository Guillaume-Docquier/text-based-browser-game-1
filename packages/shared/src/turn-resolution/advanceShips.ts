import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { ShipId } from "#shared/domain/world/ships/Ship.ts"
import { tripPosition, type BodyRef, type Trip } from "#shared/domain/world/ships/travel.ts"
import { inSurveyRange } from "#shared/domain/world/vision.ts"
import type { TurnState } from "./TurnState.ts"

export type ShipMovement = {
  readonly shipUpdates: ReadonlyArray<{ shipId: ShipId; station: BodyRef | null; trip: Trip | null; segmentDistance: number }>
  readonly haulLegs: ReadonlyArray<{ itemId: ItemId; playerId: PlayerId; distance: number }>
  readonly surveyedPlanets: ReadonlyMap<PlayerId, ReadonlySet<PlanetId>>
}
type Segment = { start: { x: number; y: number }; end: { x: number; y: number }; update: ShipMovement["shipUpdates"][number] }

function advanceTrip({ shipId, route, completedTurns }: TurnState["shipMoves"][number]): Segment {
  const next = completedTurns + 1
  const arrived = next >= route.turns
  const start = completedTurns === 0 ? route.origin : tripPosition({ route, completedTurns })
  const end = arrived ? route.destination : tripPosition({ route, completedTurns: next })
  const station: BodyRef | null = arrived ? { kind: route.destination.kind, id: route.destination.id } : null
  const trip = arrived ? null : { route, completedTurns: next }
  const segmentDistance = Math.hypot(end.x - start.x, end.y - start.y)
  return { start, end, update: { shipId, station, trip, segmentDistance } }
}

export function advanceShips(state: Pick<TurnState, "shipMoves" | "planets">): ShipMovement {
  const surveyedPlanets = new Map<PlayerId, Set<PlanetId>>()
  const haulLegs: Array<{ itemId: ItemId; playerId: PlayerId; distance: number }> = []
  const shipUpdates = state.shipMoves.map((move) => {
    const { start, end, update } = advanceTrip(move)
    const surveyed = surveyedPlanets.get(move.playerId) ?? new Set<PlanetId>()
    for (const planet of state.planets.filter((p) => inSurveyRange(p, start, end))) {
      surveyed.add(planet.id)
    }
    surveyedPlanets.set(move.playerId, surveyed)
    if (update.segmentDistance > 0) {
      for (const itemId of move.cargoIds) {
        haulLegs.push({ itemId, playerId: move.playerId, distance: update.segmentDistance })
      }
    }
    return update
  })
  return { surveyedPlanets, haulLegs, shipUpdates }
}
