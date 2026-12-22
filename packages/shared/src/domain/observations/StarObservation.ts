import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { Star } from "#shared/domain/world/stars/Star.ts"
import type { StarId } from "#shared/domain/world/stars/StarId.ts"

export type StarObservation = Readonly<{
  starId: StarId
  observedTurn: TurnNumber
  visibleAtObservation: boolean
  name: string
  preset: Star["preset"]
}>

export const StarObservation = {
  create: (star: Star, observedTurn: TurnNumber, visibleAtObservation: boolean): StarObservation => ({
    starId: star.id,
    observedTurn,
    visibleAtObservation,
    name: star.name,
    preset: star.preset,
  }),
}
