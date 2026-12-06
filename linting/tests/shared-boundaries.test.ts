import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { LintSession } from "./lint-session.ts"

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
    "turn-planning/helper.ts",
    "turn-planning/TurnPlan.stub.ts",
    "turn-resolution/resolveTurn.extra.test.ts",
    "galaxy-creation/TurnPlan.ts",
  ])("should reject a new module root file at %s", async (path) => {
    // Arrange
    const fixture = {
      path: `packages/shared/src/${path}`,
      code: `
        export type Value = string
      `,
    }

    // Act
    const diagnostics = await session.lint(fixture)

    // Assert
    expect(diagnostics).toStrictEqual(["boundaries(no-unknown-files)"])
  })

  it.each(["turn-planning/planTurn.ts", "turn-planning/internal/helper.ts", "another-module/helper.ts"])(
    "should reject app imports from shared files at %s",
    async (path) => {
      // Arrange
      const fixture = {
        path: `packages/shared/src/${path}`,
        code: `
          import type { TrpcRouter } from "@api-types"

          export type Router = TrpcRouter
        `,
      }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(["boundaries(dependencies)"])
    },
  )

  it.each([
    "turn-planning/TurnPlan.ts",
    "turn-planning/planTurn.ts",
    "turn-planning/planTurn.test.ts",
    "turn-resolution/TurnState.ts",
    "turn-resolution/resolveTurn.ts",
    "turn-resolution/resolveTurn.test.ts",
    "galaxy-creation/GalaxyCreationSettings.ts",
    "galaxy-creation/createGalaxy.ts",
    "galaxy-creation/createGalaxy.test.ts",
    "turn-planning/internal/helper.ts",
    "turn-resolution/internal/resolveTurn.test.ts",
    "galaxy-creation/internal/nested/helper.ts",
    "domain/helper.ts",
  ])("should allow source files at %s", async (path) => {
    // Arrange
    const fixture = {
      path: `packages/shared/src/${path}`,
      code: `
        export type Value = string
      `,
    }

    // Act
    const diagnostics = await session.lint(fixture)

    // Assert
    expect(diagnostics).toStrictEqual([])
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
})
