import { branded, type Rng } from "@guillaume-docquier/tools-ts"
import { addCredits } from "#shared/domain/games/credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BuildingType, TRADE_CENTER_INCOME } from "#shared/domain/world/buildings/Building.ts"
import type { ConstructionOrder } from "#shared/domain/world/buildings/ConstructionOrder.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { SHIP_ID_PREFIX, type Ship, type ShipId } from "#shared/domain/world/ships/Ship.ts"
import { tripPosition, traveledDistance, type BodyRef, type Trip } from "#shared/domain/world/ships/travel.ts"
import { inSurveyRange } from "#shared/domain/world/vision.ts"
import type { TurnState } from "#shared/turn-resolution/TurnState.ts"

export type TurnResolution = {
  readonly shipsToLaunch: ReadonlyArray<Pick<Ship, "id" | "ownerPlayerId" | "type" | "planetId">>
  readonly surveyedPlanets: ReadonlyMap<PlayerId, ReadonlySet<PlanetId>>
  readonly creditChanges: ReadonlyMap<PlayerId, string>
  readonly shipUpdates: ReadonlyArray<{ shipId: ShipId; station: BodyRef | null; trip: Trip | null; segmentDistance: number }>
  readonly buildingsToPlace: ReadonlyArray<Pick<ConstructionOrder, "planetId" | "site" | "type">>
}

export function resolveTurn(state: TurnState, _rng: Rng): TurnResolution {
  const owners = new Map(state.planets.map((planet) => [planet.id, planet.ownerPlayerId]))
  const creditChanges = new Map<PlayerId, string>()
  for (const building of state.buildings) {
    const owner = owners.get(building.planetId) ?? null
    if (building.type === BuildingType.TRADE_CENTER && owner !== null) {
      creditChanges.set(owner, addCredits(creditChanges.get(owner) ?? 0, TRADE_CENTER_INCOME))
    }
  }
  const buildingsToPlace = state.constructionOrders.map(({ playerId, planetId, type, site, cost }) => {
    creditChanges.set(playerId, addCredits(creditChanges.get(playerId) ?? 0, -cost))
    return { planetId, type, site }
  })
  const shipsToLaunch = state.players
    .map((player) => player.id)
    .toSorted()
    .flatMap((ownerPlayerId, seat) =>
      state.shipbuildOrders
        .filter((order) => order.playerId === ownerPlayerId)
        .toSorted((a, b) => a.yardId.localeCompare(b.yardId))
        .map(({ type, planetId, cost }, index) => {
          creditChanges.set(ownerPlayerId, addCredits(creditChanges.get(ownerPlayerId) ?? 0, -cost))
          return { id: branded<ShipId>(`${SHIP_ID_PREFIX[type]}-${seat + 1}-${state.turn}-${index + 1}`), ownerPlayerId, type, planetId }
        }),
    )
  const surveyedPlanets = new Map<PlayerId, Set<PlanetId>>()
  const shipUpdates = state.shipMoves.map(({ shipId, playerId, route, completedTurns }) => {
    if (completedTurns === 0) {
      creditChanges.set(playerId, addCredits(creditChanges.get(playerId) ?? 0, -route.cost))
    }
    const next = completedTurns + 1
    const arrived = next >= route.turns
    const start = completedTurns === 0 ? route.origin : tripPosition({ route, completedTurns })
    const end = arrived ? route.destination : tripPosition({ route, completedTurns: next })
    const surveyed = surveyedPlanets.get(playerId) ?? new Set<PlanetId>()
    for (const planet of state.planets) {
      if (inSurveyRange(planet, start, end)) {
        surveyed.add(planet.id)
      }
    }
    surveyedPlanets.set(playerId, surveyed)
    const segmentDistance = traveledDistance(route, next) - traveledDistance(route, completedTurns)
    return {
      shipId,
      station: arrived ? { kind: route.destination.kind, id: route.destination.id } : null,
      trip: arrived ? null : { route, completedTurns: next },
      segmentDistance,
    }
  })
  return { shipsToLaunch, creditChanges, buildingsToPlace, shipUpdates, surveyedPlanets }
}
