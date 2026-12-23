import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { v4 } from "uuid"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { StarObservation } from "./StarObservation.ts"

export function createStarObservationStub({
  starId = v4(),
  observedTurn = 1,
  visibleAtObservation = true,
  ...star
}: Partial<UnbrandedProperties<StarObservation>> = {}): StarObservation {
  return StarObservation.full({
    star: createStarStub({ id: starId, ...star }),
    observedTurn: TurnNumber.create(observedTurn),
    visibleAtObservation,
  })
}
