import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { describe, expect, it } from "vitest"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { generateGalaxyAttributes } from "#shared/galaxy-creation/attributes/generateGalaxyAttributes.ts"
import { generateHomePlanets } from "#shared/galaxy-creation/home-planets/generateHomePlanets.ts"
import { systemTopologyGenerator } from "#shared/galaxy-creation/topology/systemTopologyGenerator.ts"
import { createSeededRng } from "#shared/testing/createSeededRng.ts"

describe("generateHomePlanets", () => {
  it("should assign homes at both distance limits and skip systems outside them", () => {
    // Arrange
    const rng = createSeededRng(42)
    const playerIds = Array.from({ length: 2 }, () => typedParse(PlayerIdSchema, v4()))
    const systems = [10, 15, 9, 16].map((distance) => systemTopologyGenerator({ x: 50.5 + distance, y: 50.5 }, rng))
    const galaxyTopology = { width: 101, height: 101, systems }
    const unownedGalaxy = generateGalaxyAttributes({ galaxyTopology, rng })

    // Act
    const galaxy = generateHomePlanets({ galaxy: unownedGalaxy, center: { x: 50.5, y: 50.5 }, playerIds, rng })

    // Assert
    expect(galaxy.systems.map(({ planets }) => planets.filter((p) => p.ownerPlayerId !== null).length)).toStrictEqual([1, 1, 0, 0])
  })
})
