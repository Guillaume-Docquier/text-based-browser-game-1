import type { XY } from "@guillaume-docquier/tools-ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"

export function createTargetStub(
  kind: "planet" | "star",
  positions: readonly XY[],
): Pick<GameState, "stars" | "planets"> & { ids: string[] } {
  const stars = kind === "star" ? positions.map((position) => createStarStub(position)) : []
  const planets = kind === "planet" ? positions.map((position) => createPlanetStub(position)) : []
  return { stars, planets, ids: [...stars, ...planets].map((body) => body.id) }
}
