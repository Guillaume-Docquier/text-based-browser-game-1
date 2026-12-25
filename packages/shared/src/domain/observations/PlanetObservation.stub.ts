import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { v4 } from "uuid"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { PlanetObservation } from "./PlanetObservation.ts"

export function createPlanetObservationStub({
  planetId = v4(),
  observedTurn = 1,
  visibleAtObservation = true,
  buildings = [],
  ...planet
}: Partial<UnbrandedProperties<PlanetObservation>> = {}): PlanetObservation {
  return PlanetObservation.full({
    planet: createPlanetStub({ id: planetId, ...planet }),
    buildings,
    observedTurn: TurnNumber.create(observedTurn),
    visibleAtObservation,
  })
}
