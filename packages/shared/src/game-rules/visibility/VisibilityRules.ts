import type { Enumify } from "@guillaume-docquier/tools-ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"

export type ObservationState = Enumify<typeof ObservationState>
export const ObservationState = {
  UNKNOWN: "UNKNOWN",
  VISIBLE: "VISIBLE",
  EXPLORED: "EXPLORED",
} as const

type Observation = Readonly<{ observedTurn: TurnNumber; visibleAtObservation: boolean }>

export const VisibilityRules = {
  state: (observation: Observation | null | undefined, turn: TurnNumber): ObservationState => {
    if (observation === null || observation === undefined) {
      return ObservationState.UNKNOWN
    }
    return observation.observedTurn === turn && observation.visibleAtObservation ? ObservationState.VISIBLE : ObservationState.EXPLORED
  },
  age: (observedTurn: TurnNumber, turn: TurnNumber): number => turn - observedTurn,
}
