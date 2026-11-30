import { describe, expect, it } from "vitest"
import { checkCoverage, type TestReport } from "./src/requirement-coverage.ts"

const requirement = { id: "GC-0001", description: "Each planet is unowned.", file: "src/createGalaxy.requirements.md", line: 12 }
const title = "GC-0001 Each planet is unowned."

describe("checkCoverage", () => {
  function report(cases: Array<{ title: string; status: string }>, name = "src/createGalaxy.test.ts"): TestReport {
    return { testResults: [{ name, assertionResults: cases }] }
  }

  it("should accept an empty specification with ordinary tests", () => {
    expect(checkCoverage([], report([{ title: "generates a map", status: "passed" }]))).toStrictEqual({ results: [], errors: [] })
  })

  it("should report every passing example for the same requirement", () => {
    const cases = ["empty", "one planet"].map((label) => ({ title: `${title} [${label}]`, status: "passed" }))
    expect(checkCoverage([requirement], report(cases))).toStrictEqual({
      results: ["passed | GC-0001 Each planet is unowned. [empty]", "passed | GC-0001 Each planet is unowned. [one planet]"],
      errors: [],
    })
  })

  it.each(["failed", "pending", "skipped", "todo"])("should reject a %s row alongside a passing row", (status) => {
    const cases = [
      { title, status: "passed" },
      { title: `${title} [empty]`, status },
    ]
    expect(checkCoverage([requirement], report(cases)).errors).toStrictEqual([
      `Requirement case did not pass: ${status} | ${title} [empty]`,
    ])
  })

  it("should identify an unknown ID and a missing requirement", () => {
    const cases = [{ title: "GC-OLD-0003 Old requirement.", status: "passed" }]
    expect(checkCoverage([requirement], report(cases)).errors).toStrictEqual([
      "Unknown requirement GC-OLD-0003 in src/createGalaxy.test.ts: passed | GC-OLD-0003 Old requirement.",
      "Missing test for GC-0001 at src/createGalaxy.requirements.md:12",
    ])
  })

  it("should report expected and actual wording even when another row matches", () => {
    const stale = "GC-0001 Each planet is unowned. Except Earth."
    const cases = [title, stale].map((name) => ({ title: name, status: "passed" }))
    expect(checkCoverage([requirement], report(cases)).errors).toStrictEqual([
      `Title mismatch for GC-0001. Expected: ${title} | Reported: ${stale}`,
    ])
  })

  it("should require a result from the associated entry point test file", () => {
    expect(checkCoverage([requirement], report([{ title, status: "passed" }], "other.test.ts")).errors).toStrictEqual([
      "GC-0001 belongs in src/createGalaxy.test.ts, reported in other.test.ts.",
      "Missing test for GC-0001 at src/createGalaxy.requirements.md:12",
    ])
  })
})
