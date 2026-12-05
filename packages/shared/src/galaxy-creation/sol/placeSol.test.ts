import { describe, expect, it } from "vitest"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"
import { placeSol } from "./placeSol.ts"

describe("placeSol", () => {
  it.each([5, 7])("should reuse a system at the %i LY boundary", (distance) => {
    // Arrange
    const star = { x: 50 + distance, y: 50 }
    const topology = { width: 100, height: 100, systems: [{ star, planets: [] }] }

    // Act
    const result = placeSol(topology, createSeededRng(42))

    // Assert
    expect(result.sol).toStrictEqual(star)
    expect(result.topology.systems).toHaveLength(1)
  })

  it("should add Sol near an existing system when no star is in range", () => {
    // Arrange
    const star = { x: 57.5, y: 50.5 }
    const topology = { width: 100, height: 100, systems: [{ star, planets: [] }] }

    // Act
    const result = placeSol(topology, createSeededRng(42))

    // Assert
    expect(result.sol).toStrictEqual({ x: 56.5, y: 50.5 })
    expect(result.topology.systems.map((system) => system.star)).toStrictEqual([star, result.sol])
  })
})
