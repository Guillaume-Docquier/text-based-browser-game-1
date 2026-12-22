import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { ObservationState } from "#shared/domain/observations/ObservationState.ts"

type Observation = Readonly<{ observedTurn: TurnNumber; visibleAtObservation: boolean }>

export const ObservationRules = {
  state: (observation: Observation | null | undefined, turn: TurnNumber): ObservationState => {
    if (observation === null || observation === undefined) {
      return ObservationState.UNKNOWN
    }
    return observation.observedTurn === turn && observation.visibleAtObservation ? ObservationState.VISIBLE : ObservationState.EXPLORED
  },
  age: (observedTurn: TurnNumber, turn: TurnNumber): number => turn - observedTurn,
}
