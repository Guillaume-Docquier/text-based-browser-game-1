import { describe, expect, it } from "vitest"
import { galaxyDensity } from "./galaxyDensity.ts"

describe("galaxyDensity", () => {
  it("should count occupied sectors once and use the central four rows and columns for inner density", () => {
    // Arrange
    const stars = [
      { x: 30, y: 30 },
      { x: 31, y: 30 },
      { x: 69.99, y: 69.99 },
      { x: 70, y: 30 },
      { x: 30, y: 29.99 },
    ]

    // Act
    const density = galaxyDensity(stars, 100)

    // Assert
    expect(density).toBe("4% coverage | 0.19% inner density | 0.02% outer density")
  })
})
