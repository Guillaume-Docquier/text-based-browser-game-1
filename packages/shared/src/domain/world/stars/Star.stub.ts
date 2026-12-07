import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { StarSchema, type Star } from "#shared/domain/world/stars/Star.ts"
import { StarPreset } from "#shared/domain/world/stars/StarPreset.ts"

export function createStarStub({ id = v4(), ...overrides }: Partial<UnbrandedProperties<Star>> = {}): Star {
  return typedParse(StarSchema, {
    preset: StarPreset.NONE,
    id,
    name: `star-${id}`,
    coordinates: "00:00:00",
    x: 0,
    y: 0,
    ...overrides,
  })
}
