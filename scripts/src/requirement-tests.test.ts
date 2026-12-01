import { mkdtempDisposableSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { requirementTestErrors } from "./requirement-tests.ts"

describe("requirementTestErrors", () => {
  it("should report a syntax error and continue checking the next file", () => {
    using directory = mkdtempDisposableSync(path.join(tmpdir(), "requirement-tests-"))
    const galaxy = path.join(directory.path, "galaxy.requirements.md")
    const turn = path.join(directory.path, "turn.requirements.md")
    const galaxyTest = path.join(directory.path, "galaxy.test.ts")
    const turnTest = path.join(directory.path, "turn.test.ts")
    writeFileSync(galaxyTest, "const =")
    const rows = [
      { id: "GC-0001", description: "A planet exists.", file: galaxy, line: 4 },
      { id: "TR-0001", description: "A turn starts.", file: turn, line: 4 },
    ]

    expect(requirementTestErrors(rows)).toStrictEqual([
      `${galaxyTest}: Unexpected token`,
      `${turn}:4: Missing test for "TR-0001 A turn starts." in ${turnTest}`,
    ])
  })

  it("should match literal it and it.each titles in the associated file without executing tests", () => {
    using directory = mkdtempDisposableSync(path.join(tmpdir(), "requirement-tests-"))
    const file = path.join(directory.path, "galaxy.requirements.md")
    const testFile = path.join(directory.path, "galaxy.test.ts")
    writeFileSync(
      testFile,
      [
        'import { it } from "vitest"',
        'throw new Error("Must not execute this module")',
        'it("GC-0001 A planet exists.", () => {})',
        "it.each([{ name: makeCase(1) }])(\n  'GC-0002 Every planet has a name. [$name]', () => {})",
        "it.each([1])(`GC-0003 Every name is unique.`, () => {})",
      ].join("\n"),
    )
    const rows = [
      { id: "GC-0001", description: "A planet exists.", file, line: 4 },
      { id: "GC-0002", description: "Every planet has a name.", file, line: 5 },
      { id: "GC-0003", description: "Every name is unique.", file, line: 6 },
    ]

    expect(requirementTestErrors(rows)).toStrictEqual([])
  })

  it("should report only declarations missing an exact test title in their own file", () => {
    using directory = mkdtempDisposableSync(path.join(tmpdir(), "requirement-tests-"))
    const file = path.join(directory.path, "galaxy.requirements.md")
    const testFile = path.join(directory.path, "galaxy.test.ts")
    const expected = "GC-0001 A planet exists."
    const exactCall = `it("${expected}", () => {})`
    writeFileSync(path.join(directory.path, "unrelated.test.ts"), exactCall)
    writeFileSync(
      testFile,
      [
        `// ${exactCall}`,
        `/* ${exactCall} */`,
        `const example = '${exactCall}'`,
        `helper.${exactCall}`,
        `it.skip("${expected}", () => {})`,
        `it("${expected} [ordinary test]", () => {})`,
        'it.each([1])("GC-0001 A planet existed. [%s]", () => {})',
        'it("GC-0002 Each name is unique.", () => {})',
        'it("GC-9999 A retired requirement.", () => {})',
      ].join("\n"),
    )
    const rows = [
      { id: "GC-0001", description: "A planet exists.", file, line: 4 },
      { id: "GC-0002", description: "Each name is unique.", file, line: 5 },
    ]

    expect(requirementTestErrors(rows)).toStrictEqual([`${file}:4: Missing test for "${expected}" in ${testFile}`])
  })

  it("should identify each requirement when the associated test file is missing", () => {
    using directory = mkdtempDisposableSync(path.join(tmpdir(), "requirement-tests-"))
    const file = path.join(directory.path, "turn.requirements.md")
    const testFile = path.join(directory.path, "turn.test.ts")
    const rows = [
      { id: "TR-0001", description: "A turn starts.", file, line: 4 },
      { id: "TR-0002", description: "A turn ends.", file, line: 5 },
    ]

    expect(requirementTestErrors(rows)).toStrictEqual([
      `${file}:4: Missing test for "TR-0001 A turn starts." in ${testFile}`,
      `${file}:5: Missing test for "TR-0002 A turn ends." in ${testFile}`,
    ])
  })
})
