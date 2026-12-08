import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { LintSession } from "./lint-session.ts"

const forbiddenImport = ["boundaries(dependencies)"]

describe("shared module boundaries", () => {
  const session = new LintSession()

  // oxlint-disable-next-line vitest/no-hooks -- Start one Oxlint process for all cases in this file.
  beforeAll(async () => {
    await session.start()
  })

  afterAll(async () => {
    await session.stop()
  })

  it.each([
    {
      behavior: "reject an import from testing in a domain module",
      path: "packages/shared/src/domain/boundary-fixture.ts",
      expected: ["boundaries(dependencies)"],
    },
    {
      behavior: "allow the same import in a domain stub because stubs may use testing helpers",
      path: "packages/shared/src/domain/boundary-fixture.stub.ts",
      expected: [],
    },
  ])("should $behavior", async ({ path, expected }) => {
    // Arrange
    const fixture = {
      path,
      code: `
        import { createSeededRng } from "../testing/createSeededRng.ts"

        export const factories = { createSeededRng }
      `,
    }

    // Act
    const diagnostics = await session.lint(fixture)

    // Assert
    expect(diagnostics).toStrictEqual(expected)
  })

  it.each([
    { origin: "domain", source: "../game-rules/Order.ts", name: "Order", expected: forbiddenImport },
    { origin: "domain", source: "shared/game-rules/Order.ts", name: "Order", expected: forbiddenImport },
    { origin: "game-rules", source: "#shared/domain/players/PlayerId.ts", name: "PlayerId", expected: [] },
    { origin: "game-rules", source: "#shared/turn-planning/planTurn.ts", name: "TurnPlan", expected: forbiddenImport },
    { origin: "game-rules", source: "../turn-resolution/TurnState.ts", name: "TurnState", expected: forbiddenImport },
    {
      origin: "game-rules",
      source: "shared/galaxy-creation/GalaxyCreationSettings.ts",
      name: "GalaxyCreationSettings",
      expected: forbiddenImport,
    },
    { origin: "turn-planning", source: "#shared/game-rules/Order.ts", name: "Order", expected: [] },
    { origin: "turn-resolution", source: "../game-rules/Order.ts", name: "Order", expected: [] },
    { origin: "turn-planning", source: "#shared/turn-resolution/TurnState.ts", name: "TurnState", expected: forbiddenImport },
    { origin: "turn-resolution", source: "../turn-planning/planTurn.ts", name: "TurnPlan", expected: forbiddenImport },
  ])("should enforce $origin importing $source", async ({ origin, source, name, expected }) => {
    // Arrange
    const fixture = {
      path: `packages/shared/src/${origin}/boundary-fixture.ts`,
      code: `
        import type { ${name} } from "${source}"

        export type Input = ${name}
      `,
    }

    // Act
    const diagnostics = await session.lint(fixture)

    // Assert
    expect(diagnostics).toStrictEqual(expected)
  })
})
