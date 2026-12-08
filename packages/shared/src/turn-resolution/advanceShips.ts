import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { ShipId } from "#shared/domain/world/ships/Ship.ts"
import type { BodyRef, Trip } from "#shared/domain/world/ships/travel.ts"
import { travelSegment, type TravelSegment } from "#shared/game-rules/travel.ts"
import { inSurveyRange } from "#shared/game-rules/vision.ts"
import type { TurnState } from "./TurnState.ts"

export type ShipMovement = {
  readonly shipUpdates: ReadonlyArray<{ shipId: ShipId; station: BodyRef | null; trip: Trip | null; segmentDistance: number }>
  readonly haulLegs: ReadonlyArray<{ itemId: ItemId; playerId: PlayerId; distance: number }>
  readonly surveyedPlanets: ReadonlyMap<PlayerId, ReadonlySet<PlanetId>>
}

export function advanceShips(
  state: Pick<TurnState, "ships" | "items" | "planets">,
  departures: ReadonlyMap<ShipId, TravelSegment>,
): ShipMovement {
  const surveyedPlanets = new Map<PlayerId, Set<PlanetId>>()
  const haulLegs: Array<{ itemId: ItemId; playerId: PlayerId; distance: number }> = []
  const cargo = new Map<ShipId, ItemId[]>()
  for (const item of state.items) {
    if (item.location.kind !== "cargo") {
      continue
    }
    const ids = cargo.get(item.location.shipId) ?? []
    ids.push(item.id)
    cargo.set(item.location.shipId, ids)
  }
  const shipUpdates = state.ships
    .toSorted((a, b) => a.id.localeCompare(b.id))
    .flatMap((ship) => {
      const segment = ship.trip === null ? departures.get(ship.id) : travelSegment(ship.trip.route, ship.trip.completedTurns)
      if (segment === undefined) {
        return []
      }
      const { start, end, station, trip, segmentDistance } = segment
      const update = { shipId: ship.id, station, trip, segmentDistance }
      const surveyed = surveyedPlanets.get(ship.ownerPlayerId) ?? new Set<PlanetId>()
      for (const planet of state.planets.filter((p) => inSurveyRange(p, start, end))) {
        surveyed.add(planet.id)
      }
      surveyedPlanets.set(ship.ownerPlayerId, surveyed)
      if (update.segmentDistance > 0) {
        for (const itemId of (cargo.get(ship.id) ?? []).toSorted()) {
          haulLegs.push({ itemId, playerId: ship.ownerPlayerId, distance: update.segmentDistance })
        }
      }
      return [update]
    })
  return { surveyedPlanets, haulLegs, shipUpdates }
}
