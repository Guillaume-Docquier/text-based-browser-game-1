import { describe, expect, it } from "vitest"
import { effectPrerequisites } from "./effectPrerequisites.ts"
import { EffectType } from "./EffectType.ts"

describe("effectPrerequisites", () => {
  it("should have no cycles in the effect prerequisites", () => {
    // Arrange
    let remaining = new Set(Object.values(EffectType))
    // Act
    for (const _ of Object.values(EffectType)) {
      remaining = new Set([...remaining].filter((type) => effectPrerequisites[type].some((required) => remaining.has(required))))
    }
    // Assert
    expect([...remaining]).toStrictEqual([])
  })
})
