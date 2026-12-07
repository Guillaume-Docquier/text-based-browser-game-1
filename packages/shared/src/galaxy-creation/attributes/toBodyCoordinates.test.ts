import { describe, expect, it } from "vitest"
import { toBodyCoordinates } from "#shared/galaxy-creation/attributes/toBodyCoordinates.ts"

describe("toBodyCoordinates", () => {
  it.each([
    { orbitDistanceAU: 0, expected: "31:42:00" },
    { orbitDistanceAU: 1, expected: "31:42:01" },
    { orbitDistanceAU: 4.6, expected: "31:42:05" },
    { orbitDistanceAU: 50, expected: "31:42:50" },
  ])("should format an orbit of $orbitDistanceAU AU as $expected", ({ orbitDistanceAU, expected }) => {
    // Arrange
    const starPosition = { x: 12.75, y: 34.25 }

    // Act
    const coordinates = toBodyCoordinates(starPosition, orbitDistanceAU)

    // Assert
    expect(coordinates).toBe(expected)
  })
})
