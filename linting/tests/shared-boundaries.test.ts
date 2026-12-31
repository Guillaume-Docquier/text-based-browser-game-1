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
  const invalidTitle = ["vitest(valid-title)"]
  const invalidRoot = ["cosmic-empires(module-root-files)"]

  const source = `
    export type Value = string
  `
  const testingImport = `
    import { createSeededRng } from "#shared/testing/createSeededRng.ts"

    export const factories = { createSeededRng }
  `
  const appImport = `
    import type { TrpcRouter } from "@api-types"

    export type Router = TrpcRouter
  `

  function typeImport(target: string, name: string): string {
    return `
      import type { ${name} } from "#shared/${target}"

      export type Value = ${name}
    `
  }

  function suite(title: string): string {
    return `
      import { describe, expect, it } from "vitest"

      describe("example", () => {
        it("${title}", () => {
          expect(Math.abs(-1)).toBe(1)
        })
      })
    `
  }

  describe("fog-of-war", () => {
    const directory = "packages/shared/src/fog-of-war"
    const galaxyImport = typeImport("galaxy-creation/GalaxyCreationSettings.ts", "GalaxyCreationSettings")
    const benchmarkImport = typeImport("fog-of-war/benchmarks/createBenchmarkScenarios.ts", "BenchmarkCase")

    it.each([
      ["benchmarks/createBenchmarkScenarios.ts", galaxyImport, []],
      ["benchmarks/createBenchmarkScenarios.ts", testingImport, []],
      ["computeFogOfWarUpdates.ts", galaxyImport, forbidden],
      ["computeFogOfWarUpdates.ts", testingImport, forbidden],
      ["computeFogOfWarUpdates.ts", benchmarkImport, forbidden],
    ] as const)(
      "should isolate galaxy generation and seeded fixture setup in the benchmarks folder (%s, %s)",
      async (file, code, expected) => {
        // Arrange
        const fixture = { path: `${directory}/${file}`, code }

        // Act
        const diagnostics = await session.lint(fixture)

        // Assert
        expect(diagnostics).toStrictEqual(expected)
      },
    )
  })

  describe("turn-resolution", () => {
    const directory = "packages/shared/src/turn-resolution"

    it.each([
      ["resolveTurn.ts", []],
      ["resolveTurn.test.ts", []],
      ["GameState.ts", invalidRoot],
      ["TurnState.ts", invalidRoot],
      ["internal/resolveTurn.test.ts", []],
      ["resolveTurn.extra.test.ts", invalidRoot],
    ] as const)("should enforce the module root file list for %s", async (file, expected) => {
      // Arrange
      const fixture = { path: `${directory}/${file}`, code: source }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(expected)
    })

    it.each([
      ["resolveTurn.test.ts", "TR-TIE-0001 example", []],
      ["resolveTurn.test.ts", "GC-0001 example", invalidTitle],
      ["internal/helper.test.ts", "should accept an ordinary title", []],
    ] as const)("should require TR IDs only in resolveTurn.test.ts (%s, %s)", async (file, title, expected) => {
      // Arrange
      const fixture = { path: `${directory}/${file}`, code: suite(title) }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(expected)
    })

    it.each(["resolveTurn.ts", "resolveTurn.test.ts"])("should allow Domain imports in %s", async (file) => {
      // Arrange
      const fixture = { path: `${directory}/${file}`, code: typeImport("domain/games/GameId.ts", "GameId") }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual([])
    })

    it.each(["resolveTurn.ts", "resolveTurn.test.ts"])("should reject Galaxy Creation imports in %s", async (file) => {
      // Arrange
      const fixture = {
        path: `${directory}/${file}`,
        code: typeImport("galaxy-creation/GalaxyCreationSettings.ts", "GalaxyCreationSettings"),
      }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(forbidden)
    })

    it.each(["resolveTurn.ts", "resolveTurn.test.ts"])("should allow Game Rules imports in %s", async (file) => {
      // Arrange
      const fixture = {
        path: `${directory}/${file}`,
        code: typeImport("game-rules/orders/submission-finalizers/finalizeMoveShipOrderSubmission.ts", "MoveShipOrderSubmissionContext"),
      }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual([])
    })

    it.each([
      ["resolveTurn.ts", forbidden],
      ["resolveTurn.test.ts", []],
      ["internal/helper.stub.ts", []],
    ] as const)("should allow Testing imports only in tests and stubs (%s)", async (file, expected) => {
      // Arrange
      const fixture = { path: `${directory}/${file}`, code: testingImport }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(expected)
    })
  })

  describe("game-rules", () => {
    it.each([
      ["game-rules/orders/submission-finalizers/finalizeMoveShipOrderSubmission.ts", "MoveShipOrderSubmissionContext", []],
      ["domain/games/GameId.ts", "GameId", []],
      ["domain/games/GameState.ts", "GameState", []],
      ["fog-of-war/computeFogOfWarUpdates.ts", "PlayerFogOfWarUpdate", forbidden],
      ["turn-resolution/effects/Effect.ts", "Effect", forbidden],
      ["galaxy-creation/GalaxyCreationSettings.ts", "GalaxyCreationSettings", forbidden],
    ] as const)("should enforce the dependency rule for imports from %s", async (target, name, expected) => {
      // Arrange
      const fixture = { path: "packages/shared/src/game-rules/orders/helper.ts", code: typeImport(target, name) }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(expected)
    })
  })

  describe("galaxy-creation", () => {
    const directory = "packages/shared/src/galaxy-creation"

    it.each([
      ["createGalaxy.ts", []],
      ["createGalaxy.test.ts", []],
      ["GalaxyCreationSettings.ts", []],
      ["internal/nested/helper.ts", []],
      ["helper.ts", invalidRoot],
    ] as const)("should enforce the module root file list for %s", async (file, expected) => {
      // Arrange
      const fixture = { path: `${directory}/${file}`, code: source }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(expected)
    })

    it.each([
      ["createGalaxy.test.ts", "GC-STAR-0001 example", []],
      ["createGalaxy.test.ts", "GC-001 example", invalidTitle],
      ["internal/helper.test.ts", "should accept an ordinary title", []],
    ] as const)("should require GC IDs only in createGalaxy.test.ts (%s, %s)", async (file, title, expected) => {
      // Arrange
      const fixture = { path: `${directory}/${file}`, code: suite(title) }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(expected)
    })
  })

  describe("domain", () => {
    const directory = "packages/shared/src/domain"

    it("should allow new files at the module root", async () => {
      // Arrange
      const fixture = { path: `${directory}/helper.ts`, code: source }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual([])
    })

    it.each([
      ["boundary-fixture.ts", forbidden],
      ["boundary-fixture.stub.ts", []],
      ["boundary-fixture.test.ts", []],
    ] as const)("should allow Testing imports only in tests and stubs (%s)", async (file, expected) => {
      // Arrange
      const fixture = { path: `${directory}/${file}`, code: testingImport }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(expected)
    })
  })

  describe("another-module", () => {
    const directory = "packages/shared/src/another-module"

    it("should reject the app contract alias even in an unconfigured module", async () => {
      // Arrange
      const fixture = { path: `${directory}/helper.ts`, code: appImport }

      // Act
      const diagnostics = await session.lint(fixture)

      // Assert
      expect(diagnostics).toStrictEqual(forbidden)
    })
  })
})
