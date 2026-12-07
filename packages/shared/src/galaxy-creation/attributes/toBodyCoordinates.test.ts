import { IntegerSchema, typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { describe, expect, expectTypeOf, it } from "vitest"
import { toBodyCoordinates } from "#shared/galaxy-creation/attributes/toBodyCoordinates.ts"

describe("toBodyCoordinates", () => {
  it("should require a whole-number orbit distance", () => {
    // Act & Assert
    expectTypeOf<4.6>().not.toExtend<Parameters<typeof toBodyCoordinates>[1]>()
  })

  it.each([
    { orbitDistanceAU: typedParse(IntegerSchema, 0), expected: "31:42:00" },
    { orbitDistanceAU: typedParse(IntegerSchema, 1), expected: "31:42:01" },
    { orbitDistanceAU: typedParse(IntegerSchema, 5), expected: "31:42:05" },
    { orbitDistanceAU: typedParse(IntegerSchema, 50), expected: "31:42:50" },
  ])("should format an orbit of $orbitDistanceAU AU as $expected", ({ orbitDistanceAU, expected }) => {
    // Arrange
    const starPosition = { x: 12.75, y: 34.25 }

    // Act
    const coordinates = toBodyCoordinates(starPosition, orbitDistanceAU)

    // Assert
    expect(coordinates).toBe(expected)
  })
})
