import { Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { requirementScopeReport } from "./requirement-scope.ts"
import { linkedTickets, readTicketRequirements } from "./ticket-requirements.ts"

const header = "## Behavioral Requirements\n\n| Change | ID | Requirement |\n| --- | --- | --- |"
const repository = "example/game"

describe("behavioral requirement scope", () => {
  it("should accept inline code around IDs and preserve it in requirement descriptions", () => {
    const body = header + "\n| Add | `GC` | A `SECTOR`. |\n| Modify | `GC-0001` | Updated. |"
    expect(readTicketRequirements(body)).toStrictEqual(
      Result.Success([
        { operation: "Add", id: "GC", description: "A `SECTOR`." },
        { operation: "Modify", id: "GC-0001", description: "Updated." },
      ]),
    )
  })

  it("should read every fixes and part of link once and ignores commented template examples", () => {
    const body =
      "<!-- - fixes https://github.com/example/game/issues/42 -->\n\n- fixes #1\n- part of https://github.com/example/game/issues/2\n- fixes #2"
    expect(linkedTickets(body, repository)).toStrictEqual(["example/game/issues/1", "example/game/issues/2"])
  })

  it.each(["", "## Behavioral requirements", header, "~~~md\n" + header + "\n~~~"])(
    "should accept an absent section or an empty table",
    (body) => {
      expect(readTicketRequirements(body)).toStrictEqual(Result.Success([]))
    },
  )

  it.each([
    ["## Behavioral Requirements", "Expected a table"],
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
    expect(complete.body).toBe(`## ✅ Behavioral Requirements ✅

- https://github.com/example/game/issues/1

| | ID | Before | After | Reason |
| --- | --- | --- | --- | --- |
| ✅ | GC-STAR-0004 | - | New &#124; rule |  |
| ✅ | R1 | Old | Updated |  |
| ✅ | R2 | Retired | - |  |

- https://github.com/example/game/issues/2

✅ None requested`)

    const partial = requirementScopeReport(
      [
        ...tickets,
        {
          path: "example/game/issues/3",
          requests: readTicketRequirements(
            header + "\n| Add | GC-STAR | Missing |\n| Modify | R3 | Unchanged |\n| Modify | R1 | Other |\n| Remove | R2 | Wrong |",
          ),
        },
        { path: "example/game/issues/4", requests: readTicketRequirements("## Behavioral Requirements") },
      ],
      before,
      after,
    )
    expect(partial.passed).toBe(false)
    expect(partial.body).toContain("## ❌ Behavioral Requirements ❌")
    expect(partial.body).toContain(`- https://github.com/example/game/issues/3

| | ID | Before | After | Reason |
| --- | --- | --- | --- | --- |
| ❌ | GC-STAR | - | - | missing change |
| ❌ | R3 | Unchanged | Unchanged | missing change |
| ❌ | R1 | Old | Updated | wrong change |
| ❌ | R2 | Retired | - | wrong change |

- https://github.com/example/game/issues/4

❌ Failed to parse — Expected a table`)
  })

  it.each([
    { tickets: [], summary: "No linked tickets." },
    {
      tickets: [{ path: "example/game/issues/1", requests: readTicketRequirements("") }],
      summary: "- https://github.com/example/game/issues/1\n\n✅ None requested",
    },
  ])("should fail all changes when the ticket summary is $summary", ({ tickets, summary }) => {
    const before = new Map([
      ["R1", "Old"],
      ["R2", "Removed"],
      ["R4", "Same"],
    ])
    const after = new Map([
      ["R1", "New | text"],
      ["R3", "Added"],
      ["R4", "Same"],
    ])

    const report = requirementScopeReport(tickets, before, after)

    expect(report.passed).toBe(false)
    expect(report.body).toBe(`## ❌ Behavioral Requirements ❌

${summary}

### Unrequested changes

| | ID | Before | After |
| --- | --- | --- | --- |
| ❌ | R1 | Old | New &#124; text |
| ❌ | R2 | Removed | - |
| ❌ | R3 | - | Added |`)
  })

  it("should list only the extra change after matching requests across tickets", () => {
    const tickets = [
      { path: "example/game/issues/1", requests: readTicketRequirements(header + "\n| Modify | R1 | Updated |") },
      { path: "example/game/issues/2", requests: readTicketRequirements(header + "\n| Add | GC | New |") },
    ]
    const before = new Map([["R1", "Old"]])
    const after = new Map([
      ["R1", "Updated"],
      ["GC-0001", "New"],
      ["GC-0002", "Extra"],
    ])

    const report = requirementScopeReport(tickets, before, after)

    expect(report.passed).toBe(false)
    expect(report.body).toContain("| ✅ | R1 | Old | Updated |")
    expect(report.body).toContain("| ✅ | GC-0001 | - | New |")
    expect(report.body.split("### Unrequested changes")[1]?.trim().split("\n").slice(2)).toStrictEqual(["| ❌ | GC-0002 | - | Extra |"])
  })

  it("should fail a requested change against an empty diff", () => {
    const request = { path: "example/game/issues/1", requests: readTicketRequirements(header + "\n| Add | GC-STAR | New |") }
    const report = requirementScopeReport([request], new Map(), new Map())
    expect(report.passed).toBe(false)
    expect(report.body).toContain("| ❌ | GC-STAR | - | - | missing change |")
  })

  it("should mark the heading as failed for a ticket with an unreadable table even when no rows were parsed", () => {
    const tickets = [{ path: "example/game/issues/1", requests: readTicketRequirements("## Behavioral Requirements") }]
    const report = requirementScopeReport(tickets, new Map(), new Map())
    expect(report.passed).toBe(false)
    expect(report.body).toContain("## ❌ Behavioral Requirements ❌\n\n- https://github.com/example/game/issues/1\n\n❌ Failed to parse")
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
      expect(report.body).toContain("| ❌ | GC-STAR | - | - | missing change |")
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
    expect(report.body).toContain("| ✅ | GC-0002 | - | First |  |\n| ✅ | GC-0001 | - | Second |  |\n| ❌ | GC | - | - | missing change |")
  })

  it("should show actual wording for an incorrect addition after matching exact requests from other tickets", () => {
    const tickets = ["First", "Second"].map((description, index) => ({
      path: `example/game/issues/${index + 1}`,
      requests: readTicketRequirements(header + `\n| Add | GC | ${description} |`),
    }))
    const after = new Map([
      ["GC-0001", "Second"],
      ["GC-0002", "Different"],
    ])
    const report = requirementScopeReport(tickets, new Map(), after)
    expect(report.passed).toBe(false)
    expect(report.body).toContain("| ❌ | GC-0002 | - | Different | wrong change |")
    expect(report.body).toContain("| ✅ | GC-0001 | - | Second |  |")
    expect(report.body).not.toContain("Unrequested changes")
  })
})
