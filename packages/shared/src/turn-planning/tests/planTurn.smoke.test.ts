import { describe, expect, it } from "vitest"
import { planTurn } from "#shared/turn-planning/planTurn.ts"

describe("turn planning template", () => {
  it("should run without any inputs", () => {
    // Act & Assert
    expect(planTurn).not.toThrow()
  })
})
