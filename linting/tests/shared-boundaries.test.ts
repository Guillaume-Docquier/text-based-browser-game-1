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

  const forbidden = ["boundaries(dependencies)"]

  it.each([
    ["turn-planning/planTurn.ts", "domain/games/GameId.ts", "GameId", []],
    ["turn-planning/planTurn.test.ts", "domain/games/GameId.ts", "GameId", []],
    ["turn-planning/planTurn.test.ts", "turn-planning/TurnPlan.ts", "TurnPlan", []],
    ["turn-resolution/resolveTurn.ts", "turn-planning/TurnPlan.ts", "TurnPlan", []],
    ["turn-resolution/resolveTurn.test.ts", "turn-planning/TurnPlan.ts", "TurnPlan", []],
    ["turn-planning/planTurn.ts", "turn-resolution/TurnState.ts", "TurnState", forbidden],
    ["turn-planning/planTurn.test.ts", "turn-resolution/TurnState.ts", "TurnState", forbidden],
  ] as const)("should enforce imports from %s to %s", async (source, target, name, expected) => {
    // Arrange
    const fixture = {
      path: `packages/shared/src/${source}`,
      code: `
        import type { ${name} } from "#shared/${target}"

        export type Value = ${name}
      `,
    }

    // Act
    const diagnostics = await session.lint(fixture)

    // Assert
    expect(diagnostics).toStrictEqual(expected)
  })

  const invalidTitle = ["vitest(valid-title)"]

  it.each([
    ["turn-planning/planTurn.test.ts", "TP-0001 example", []],
    ["turn-planning/planTurn.test.ts", "TR-0001 example", invalidTitle],
    ["turn-resolution/resolveTurn.test.ts", "TR-TIE-0001 example", []],
    ["turn-resolution/resolveTurn.test.ts", "TP-0001 example", invalidTitle],
    ["galaxy-creation/createGalaxy.test.ts", "GC-STAR-0001 example", []],
    ["galaxy-creation/createGalaxy.test.ts", "GC-001 example", invalidTitle],
    ["turn-planning/internal/helper.test.ts", "should use ordinary titles outside the requirement suite", []],
  ] as const)("should enforce the title format in %s for '%s'", async (path, title, expected) => {
    // Arrange
    const fixture = {
      path: `packages/shared/src/${path}`,
      code: `
        import { describe, expect, it } from "vitest"

        describe("example", () => {
          it("${title}", () => {
            expect(Math.abs(-1)).toBe(1)
          })
        })
      `,
    }

    // Act
    const diagnostics = await session.lint(fixture)

    // Assert
    expect(diagnostics).toStrictEqual(expected)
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
    { behavior: "reject testing helpers in planning source", path: "packages/shared/src/turn-planning/planTurn.ts", expected: forbidden },
    { behavior: "allow planning tests to use testing helpers", path: "packages/shared/src/turn-planning/planTurn.test.ts", expected: [] },
    {
      behavior: "allow planning stubs to use testing helpers",
      path: "packages/shared/src/turn-planning/internal/plan.stub.ts",
      expected: [],
    },
    {
      behavior: "reject testing helpers in resolution source",
      path: "packages/shared/src/turn-resolution/resolveTurn.ts",
      expected: forbidden,
    },
    {
      behavior: "allow resolution tests to use testing helpers",
      path: "packages/shared/src/turn-resolution/resolveTurn.test.ts",
      expected: [],
    },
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
        import { createSeededRng } from "#shared/testing/createSeededRng.ts"

        export const factories = { createSeededRng }
      `,
    }

    // Act
    const diagnostics = await session.lint(fixture)

    // Assert
    expect(diagnostics).toStrictEqual(expected)
  })
})
