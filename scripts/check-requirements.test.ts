import { describe, expect, it } from "vitest"
import { duplicateRequirementIds } from "./src/requirement-files.ts"

const requirement = { id: "GC-0001", description: "Each planet is unowned.", file: "src/createGalaxy.requirements.md", line: 12 }

describe("duplicateRequirementIds", () => {
  it("should list every declaration within and across files", () => {
    const declarations = [requirement, { ...requirement, line: 15 }, { ...requirement, file: "other.requirements.md", line: 5 }]
    expect(duplicateRequirementIds(declarations)).toStrictEqual([
      "Duplicate GC-0001: src/createGalaxy.requirements.md:12, src/createGalaxy.requirements.md:15, other.requirements.md:5",
    ])
  })
})
