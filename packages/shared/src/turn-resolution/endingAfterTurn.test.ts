import { assert, integer, property } from "fast-check"
import { describe, expect, it } from "vitest"
import { endingAfterTurn } from "#shared/turn-resolution/endingAfterTurn.ts"

describe("shared match ending", () => {
  it("should meet END-0001 When final progress for the turn reaches or exceeds the fixed swarm target, record shared success on that turn, including when the completing turn is 100. Preserve the full progress, including overshoot.", () => {
    assert(
      property(integer({ min: 1, max: 100 }), integer({ min: 1, max: 192 }), integer({ min: 0, max: 200 }), (turn, target, excess) => {
        // Arrange
        const progress = target + excess
        // Act & Assert
        for (const settled of [turn, 100]) {
          expect(endingAfterTurn(settled, progress, target)).toBe("SUCCESS")
          expect(endingAfterTurn(settled, target, target)).toBe("SUCCESS")
        }
      }),
      { seed: 25100 },
    )
  })

  it("should meet END-0002 When turn 100 resolves below the target, record a shared loss for every player. Turn 100 remains playable through its normal resolution; turn 101 never opens.", () => {
    assert(
      property(integer({ min: 1, max: 192 }), integer({ min: 1, max: 99 }), (target, turn) => {
        // Arrange
        const progress = target - 1
        // Act & Assert
        expect(endingAfterTurn(turn, progress, target)).toBeNull()
        expect(endingAfterTurn(99, progress, target)).toBeNull()
        expect(endingAfterTurn(100, progress, target)).toBe("LOSS")
      }),
      { seed: 25101 },
    )
  })
})
