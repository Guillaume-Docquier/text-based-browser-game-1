import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { Result } from "@guillaume-docquier/tools-ts"
import { duplicateRequirementIds, parseRequirementFile } from "./src/requirement-files.ts"
import { requirementScopeReport, type ScannedTicket } from "./src/requirement-scope.ts"
import { linkedTickets, readTicketRequirements } from "./src/ticket-requirements.ts"

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" })
}

function readRevision(revision: string): Map<string, string> {
  const files = git("ls-tree", "-r", "-z", "--name-only", revision)
    .split("\0")
    .filter((file) => file.endsWith(".requirements.md"))
  const requirements = files.flatMap((file) => parseRequirementFile(file, git("show", `${revision}:${file}`)))
  const duplicates = duplicateRequirementIds(requirements)
  if (duplicates.length > 0) {
    throw new Error(duplicates.join("\n"))
  }
  return new Map(requirements.map((row) => [row.id, row.description]))
}

function scanTicket(path: string): ScannedTicket {
  const body = Result.tryCatch(() => execFileSync("gh", ["api", `repos/${path}`, "--jq", '.body // ""'], { encoding: "utf8" }))
  if (Result.isFailure(body)) {
    return { path, requests: Result.Failure("Could not read the ticket from GitHub.") }
  }
  return { path, requests: readTicketRequirements(body.value) }
}

const [base, head, repository, bodyFile, reportFile] = process.argv.slice(2)
const body = readFileSync(bodyFile, "utf8")
const tickets = linkedTickets(body, repository).map(scanTicket)
const ancestor = git("merge-base", base, head).trim()
const report = requirementScopeReport(tickets, readRevision(ancestor), readRevision(head))
writeFileSync(reportFile, report.body)
writeFileSync(`${reportFile}.sha256`, createHash("sha256").update(body).digest("hex"))
console.log(report.body)
if (!report.passed) {
  process.exitCode = 1
}
