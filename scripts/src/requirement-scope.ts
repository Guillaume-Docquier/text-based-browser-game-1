import { Result } from "@guillaume-docquier/tools-ts"
import type { RequestedChange } from "./ticket-requirements.ts"

type Requirements = ReadonlyMap<string, string>

export interface ScannedTicket {
  path: string
  requests: Result<RequestedChange[], string>
}

function describeChange(id: string, before: Requirements, after: Requirements): string {
  const previous = before.get(id)
  const current = after.get(id)
  if (previous === current) {
    return `${id} has no change in the PR.`
  }
  if (current === undefined) {
    return `Removed ${id}: ${previous}`
  }
  return previous === undefined ? `Added ${id}: ${current}` : `Modified ${id}: ${previous} → ${current}`
}

function takeAddedId(request: RequestedChange, additions: Map<string, string>): string | undefined {
  for (const [id, text] of additions) {
    if (text === request.description && id.match(/^(.+)-\d{4}$/)?.[1] === request.id) {
      additions.delete(id)
      return id
    }
  }
  return undefined
}

function matchRequest(
  request: RequestedChange,
  before: Requirements,
  after: Requirements,
  additions: Map<string, string>,
): { present: boolean; actual: string } {
  if (request.operation === "Add") {
    const id = takeAddedId(request, additions)
    if (id === undefined) {
      return { present: false, actual: `No new ${request.id}-NNNN ID with this exact requirement.` }
    }
    return { present: true, actual: describeChange(id, before, after) }
  }
  const previous = before.get(request.id)
  const current = after.get(request.id)
  const present =
    request.operation === "Remove"
      ? previous === request.description && current === undefined
      : previous !== undefined && previous !== current && current === request.description
  return { present, actual: describeChange(request.id, before, after) }
}

function literal(text: string): string {
  const longest = Math.max(0, ...Array.from(text.matchAll(/`+/g), ([ticks]) => ticks.length))
  const fence = "`".repeat(longest + 1)
  return `${fence} ${text} ${fence}`
}

function section(heading: string, lines: string[]): string {
  return `### ${heading}\n\n${lines.length === 0 ? "None" : lines.join("\n")}`
}

export function requirementScopeReport(
  tickets: ScannedTicket[],
  before: Requirements,
  after: Requirements,
): { body: string; passed: boolean } {
  const scanned: string[] = []
  const present: string[] = []
  const missing: string[] = []
  const added = [...after].filter(([id]) => !before.has(id))
  for (const ticket of tickets) {
    const link = `[${ticket.path.replace("/issues/", "#")}](https://github.com/${ticket.path})`
    if (Result.isFailure(ticket.requests)) {
      scanned.push(`- ❌ ${link} — ${ticket.requests.error}`)
      continue
    }
    const requests = ticket.requests.value
    scanned.push(
      `- ${link} — ${requests.length === 0 ? "No behavioral requirements requested." : `Requested changes: ${requests.length}.`}`,
    )
    const additions = new Map(added)
    for (const request of requests) {
      const match = matchRequest(request, before, after, additions)
      const wording = `${request.operation} ${request.id} ${request.description}`
      const lines = match.present ? present : missing
      lines.push(`- ${match.present ? "✅" : "❌"} ${link} · ${literal(wording)} — ${literal(match.actual)}`)
    }
  }
  const body = [
    section("Tickets scanned", scanned),
    section("Requested changes present", present),
    section("Requested changes missing or incomplete", missing),
  ].join("\n\n")
  return { body, passed: missing.length === 0 && tickets.every((ticket) => Result.isSuccess(ticket.requests)) }
}
