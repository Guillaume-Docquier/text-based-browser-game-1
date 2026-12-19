import { safeTypedParse } from "@guillaume-docquier/tools-ts/schemas"
import { describe, expect, it } from "vitest"
import { BodyRefSchema } from "#shared/domain/world/BodyRef.ts"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"

describe("BodyRefSchema", () => {
  // Arrange
  it.each([
    { type: BodyRefType.STAR, starId: "sol" },
    { type: BodyRefType.PLANET, planetId: "terra" },
  ] as const)("should reject a $type reference when its ID is not a UUID", (reference) => {
    // Act
    const result = safeTypedParse(BodyRefSchema, reference)

    // Assert
    expect(result.success).toBe(false)
  })
})
