import { describe, expect, it } from "vitest"
import { createPlanetStub } from "./planets/Planet.stub.ts"
import { PlanetSchema } from "./planets/Planet.ts"
import { PlanetPreset } from "./planets/PlanetPreset.ts"
import { createStarStub } from "./stars/Star.stub.ts"
import { StarSchema } from "./stars/Star.ts"
import { StarPreset } from "./stars/StarPreset.ts"

describe("star and planet presets", () => {
  it.each(Object.values(PlanetPreset).filter((preset) => preset !== PlanetPreset.NONE))("should reject %s on a star", (preset) => {
    // Arrange
    const star = { ...createStarStub(), preset }

    // Act
    const result = StarSchema.safeParse(star)

    // Assert
    expect(result.success).toBe(false)
  })

  it("should reject SOL on a planet", () => {
    // Arrange
    const planet = { ...createPlanetStub(), preset: StarPreset.SOL }

    // Act
    const result = PlanetSchema.safeParse(planet)

    // Assert
    expect(result.success).toBe(false)
  })
})
