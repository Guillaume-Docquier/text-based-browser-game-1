import { assert, array, constantFrom, integer, property } from "fast-check"
import { describe, it, expect } from "vitest"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { swarmProgress, swarmTarget } from "./dysonSwarm.ts"
const materialType = constantFrom("METAL" as const, "ALLOY" as const)
const playerId = PlayerIdSchema.parse("00000000-0000-4000-8000-000000000001")
describe("public swarm", () => {
  it("should meet SWRM-0001 When an ordinary Sun unload resolves, add one progress for each delivered metal and six for each delivered alloy exactly once. Loading, refining, staging at colonies and canceled deliveries add no progress.", () => {
    assert(
      property(
        integer({ min: 1, max: 16 }),
        integer({ min: 1, max: 800 }),
        array(materialType, { minLength: 1, maxLength: 32 }),
        array(materialType, { maxLength: 32 }),
        (players, turn, material, legacy) => {
          // Arrange
          const delivery = { playerId, turn }
          const rows = material.map((type) => ({ type, delivery }))
          const old = legacy.map((type) => ({ type }))
          const expected = material.filter((type) => type === "ALLOY").length * 6 + material.filter((type) => type === "METAL").length
          // Act & Assert
          expect(swarmProgress([...rows, ...old])).toBe(expected)
          expect(swarmProgress([...old, ...rows.toReversed()])).toBe(expected)
          expect(swarmProgress(structuredClone(rows))).toBe(expected)
          expect(swarmProgress(old)).toBe(0)
          expect(swarmTarget(players)).toBe(players * 12)
        },
      ),
    )
  })
})
