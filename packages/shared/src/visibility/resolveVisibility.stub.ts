import type { XY } from "@guillaume-docquier/tools-ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import type { VisibilityInput } from "./resolveVisibility.ts"

export function createVisibilityInputStub(overrides: Partial<VisibilityInput> & Pick<VisibilityInput, "playerIds">): VisibilityInput {
  return { turn: TurnNumber.create(1), stars: [], planets: [], ships: [], buildings: [], movements: [], ...overrides }
}

export function createTargetStub(
  kind: "planet" | "star",
  positions: readonly XY[],
): Pick<VisibilityInput, "stars" | "planets"> & { ids: string[] } {
  const stars = kind === "star" ? positions.map((position) => createStarStub(position)) : []
  const planets = kind === "planet" ? positions.map((position) => createPlanetStub(position)) : []
  return { stars, planets, ids: [...stars, ...planets].map((body) => body.id) }
}
