import { Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { requirementScopeReport } from "./requirement-scope.ts"
import { linkedTickets, readTicketRequirements } from "./ticket-requirements.ts"

const header = "## Behavioral requirements\n\n| Change | ID | Requirement |\n| --- | --- | --- |"
const repository = "example/game"

describe("behavioral requirement scope", () => {
  it("should read every fixes and part of link once and ignores commented template examples", () => {
    const body =
      "<!-- - fixes https://github.com/example/game/issues/42 -->\n\n- fixes #1\n- part of https://github.com/example/game/issues/2\n- fixes #2"
    expect(linkedTickets(body, repository)).toStrictEqual(["example/game/issues/1", "example/game/issues/2"])
  })

  it.each(["", header, "~~~md\n" + header + "\n~~~"])("should accept an absent section or an empty table", (body) => {
    expect(readTicketRequirements(body)).toStrictEqual(Result.Success([]))
  })

  it.each([
    ["## Behavioral requirements", "Expected a table"],
    [header.replace("Change", "Changes"), "Expected a table"],
    [header + "\n| Add | GC-0001 | New |", "Add requires an ID prefix"],
    [header + "\n| Add | | New |", "Add requires an ID prefix"],
    [header + "\n| Modify | | New |", "Data row 1"],
    [header + "\n| Remove | GC-0001 | Old | extra |", "Data row 1"],
    [header + "\n\n" + header, "more than one"],
  ])("should report malformed declarations", (body, reason) => {
    expect(readTicketRequirements(body)).toStrictEqual(Result.Failure(expect.stringContaining(reason)))
  })

  it("should check each operation against both revisions and retains diagnostics from every ticket", () => {
    const before = new Map([
      ["R1", "Old"],
      ["R2", "Retired"],
      ["R3", "Unchanged"],
    ])
    const after = new Map([
      ["R1", "Updated"],
      ["R3", "Unchanged"],
      ["GC-STAR-0004", "New | rule"],
    ])
    const tickets = [
      {
        path: "example/game/issues/1",
        requests: readTicketRequirements(
          header + "\n| Add | GC-STAR | New \\| rule |\n| Modify | R1 | Updated |\n| Remove | R2 | Retired |",
        ),
      },
      { path: "example/game/issues/2", requests: readTicketRequirements("") },
    ]
    const complete = requirementScopeReport(tickets, before, after)
    expect(complete.passed).toBe(true)
    expect(complete.body.match(/✅/g)).toHaveLength(3)
    expect(complete.body).toContain("Added GC-STAR-0004")
    expect(complete.body).toContain("No behavioral requirements requested.")
    expect(complete.body).toContain("Requested changes missing or incomplete\n\nNone")

    const partial = requirementScopeReport(
      [
        ...tickets,
        {
          path: "example/game/issues/3",
          requests: readTicketRequirements(
            header + "\n| Add | GC-STAR | Missing |\n| Modify | R3 | Unchanged |\n| Modify | R1 | Other |\n| Remove | R2 | Wrong |",
          ),
        },
        { path: "example/game/issues/4", requests: readTicketRequirements("## Behavioral requirements") },
      ],
      before,
      after,
    )
    expect(partial.passed).toBe(false)
    expect(partial.body.match(/❌/g)).toHaveLength(5)
    expect(partial.body).toContain("Old → Updated")
    expect(partial.body).toContain("Expected a table")
  })

  it("should fail a requested change against an empty diff and reports empty headings", () => {
    const request = { path: "example/game/issues/1", requests: readTicketRequirements(header + "\n| Add | GC-STAR | New |") }
    const report = requirementScopeReport([request], new Map(), new Map())
    expect(report.passed).toBe(false)
    expect(report.body).toContain("Requested changes present\n\nNone")
    expect(report.body).toContain("No new GC-STAR-NNNN ID")
  })

  it.each(["GC-PLNT-0005", "GC-0005", "GC-STARX-0005", "GC-STAR", "GC-STAR-5"])(
    "should report the requested prefix when the new ID is %s",
    (id) => {
      const requests = readTicketRequirements(header + "\n| Add | GC-STAR | Each star has a name. |")
      const report = requirementScopeReport(
        [{ path: "example/game/issues/1", requests }],
        new Map(),
        new Map([[id, "Each star has a name."]]),
      )
      expect(report.passed).toBe(false)
      expect(report.body).toContain("No new GC-STAR-NNNN ID with this exact requirement.")
    },
  )

  it("should identify the third addition when the diff supplies only the first two", () => {
    const requests = readTicketRequirements(header + "\n| Add | GC | First |\n| Add | GC | Second |\n| Add | GC | Third |")
    const after = new Map([
      ["GC-0001", "Second"],
      ["GC-0002", "First"],
    ])
    const report = requirementScopeReport([{ path: "example/game/issues/1", requests }], new Map(), after)
    expect(report.passed).toBe(false)
    const [present, missing] = report.body.split("### Requested changes missing or incomplete")
    expect(present).toContain("Added GC-0002: First")
    expect(present).toContain("Added GC-0001: Second")
    expect(missing).toContain("❌")
    expect(missing).toContain("Add GC Third")
  })
})
