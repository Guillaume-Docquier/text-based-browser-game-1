import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { Star } from "#shared/domain/world/stars/Star.ts"
import type { StarId } from "#shared/domain/world/stars/StarId.ts"

export type StarObservation = Readonly<{
  starId: StarId
  name: string
  preset: Star["preset"]
  observedTurn: TurnNumber
  visibleAtObservation: boolean
}>

export const StarObservation = {
  full: ({
    star,
    observedTurn,
    visibleAtObservation,
  }: {
    star: Star
    observedTurn: TurnNumber
    visibleAtObservation: boolean
  }): StarObservation => ({
    starId: star.id,
    name: star.name,
    preset: star.preset,
    observedTurn,
    visibleAtObservation,
  }),
}
