import type { PlanetView, StarView } from "@api-types"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { ObservationRules } from "shared/game-rules/observations/ObservationRules.ts"

export function starName(star: StarView): string {
  return star.state === ObservationState.UNKNOWN ? "Unknown star" : star.name
}

export function planetName(planet: PlanetView): string {
  return planet.state === ObservationState.UNKNOWN ? "Unknown planet" : planet.name
}

export function observationLabel(observedTurn: TurnNumber, turn: TurnNumber): string {
  const age = ObservationRules.age(observedTurn, turn)
  // INTENT: Turn one includes starting observations of Sol before any ship can survey it.
  return age === 0 && turn > 1 ? "Surveyed this turn" : `Last seen ${age} ${age === 1 ? "turn" : "turns"} ago`
}
