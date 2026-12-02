import { Result } from "@guillaume-docquier/tools-ts"
import type { RequestedChange } from "./ticket-requirements.ts"

type Requirements = ReadonlyMap<string, string>

export interface ScannedTicket {
  path: string
  requests: Result<RequestedChange[], string>
}

interface Report {
  passed: boolean
  body: string
}

function status(passed: boolean): string {
  return passed ? "✅" : "❌"
}

function cell(text: string | undefined): string {
  return text?.replace(/[&<>|\\`*_~[\]]/g, (char) => `&#${char.charCodeAt(0)};`) ?? "-"
}

function prefix(id: string): string | undefined {
  return id.match(/^(.+)-\d{4}$/)?.[1]
}

function matchTicketAdditions(ticket: ScannedTicket, added: Requirements): Array<[RequestedChange, string | undefined]> {
  if (Result.isFailure(ticket.requests)) {
    return []
  }
  const available = new Map(added)
  return ticket.requests.value
    .filter((request) => request.operation === "Add")
    .map((request) => {
      const entry = available.entries().find(([id, text]) => prefix(id) === request.id && text === request.description)
      if (entry !== undefined) {
        available.delete(entry[0])
      }
      return [request, entry?.[0]]
    })
}

type AdditionMatches = ReadonlyMap<RequestedChange, string | undefined>

function matchAdditions(tickets: ScannedTicket[], added: Requirements): AdditionMatches {
  const matches = new Map(tickets.flatMap((ticket) => matchTicketAdditions(ticket, added)))
  const missing = [...matches.keys()].filter((request) => matches.get(request) === undefined)
  const used = new Set(matches.values())
  const unused = Map.groupBy(
    [...added.keys()].filter((id) => !used.has(id)),
    prefix,
  )
  for (const [requestedPrefix, requests] of Map.groupBy(missing, (request) => request.id)) {
    const candidates = unused.get(requestedPrefix)
    if (requests.length === 1 && candidates?.length === 1) {
      matches.set(requests[0], candidates[0])
    }
  }
  return matches
}

function requirementRow(request: RequestedChange, before: Requirements, after: Requirements, additions: AdditionMatches): Report {
  if (request.operation === "Add") {
    const id = additions.get(request)
    const current = id === undefined ? undefined : after.get(id)
    return row(current === request.description, id ?? request.id, undefined, current)
  }
  const previous = before.get(request.id)
  const current = after.get(request.id)
  const passed =
    request.operation === "Remove"
      ? previous === request.description && current === undefined
      : previous !== undefined && previous !== current && current === request.description
  return row(passed, request.id, previous, current)
}

function row(passed: boolean, id: string, before: string | undefined, after: string | undefined): Report {
  const reason = passed ? "" : before === after ? "missing change" : "wrong change"
  return { passed, body: `| ${status(passed)} | ${cell(id)} | ${cell(before)} | ${cell(after)} | ${reason} |` }
}

function ticketRequirements(ticket: ScannedTicket, before: Requirements, after: Requirements, additions: AdditionMatches): Report {
  if (Result.isFailure(ticket.requests)) {
    return { passed: false, body: `❌ ${ticket.requests.error}` }
  }
  if (ticket.requests.value.length === 0) {
    return { passed: true, body: "✅ None requested" }
  }
  const rows = ticket.requests.value.map((request) => requirementRow(request, before, after, additions))
  return {
    passed: rows.every((result) => result.passed),
    body: ["| | ID | Before | After | Reason |", "| --- | --- | --- | --- | --- |", ...rows.map((result) => result.body)].join("\n"),
  }
}

function unrequestedChanges(tickets: ScannedTicket[], before: Requirements, after: Requirements, additions: AdditionMatches): string[] {
  const requests = tickets.flatMap((ticket) => (Result.isSuccess(ticket.requests) ? ticket.requests.value : []))
  const requestedIds = new Set(requests.map((request) => (request.operation === "Add" ? additions.get(request) : request.id)))

  const ids = new Set([...before.keys(), ...after.keys()])
  return [...ids.difference(requestedIds)]
    .filter((id) => before.get(id) !== after.get(id))
    .sort()
    .map((id) => `| ❌ | ${cell(id)} | ${cell(before.get(id))} | ${cell(after.get(id))} |`)
}

export function requirementScopeReport(tickets: ScannedTicket[], before: Requirements, after: Requirements): Report {
  const additions = matchAdditions(tickets, new Map([...after].filter(([id]) => !before.has(id))))
  const reports = tickets.map((ticket) => {
    const requirements = ticketRequirements(ticket, before, after, additions)
    return { passed: requirements.passed, body: `- https://github.com/${ticket.path}\n\n${requirements.body}` }
  })
  const unrequested = unrequestedChanges(tickets, before, after, additions)
  const passed = reports.every((report) => report.passed) && unrequested.length === 0
  const heading = `## ${status(passed)} Behavioral Requirements ${status(passed)}`
  const sections = reports.length === 0 ? ["No linked tickets."] : reports.map((report) => report.body)
  if (unrequested.length > 0) {
    sections.push("### Unrequested changes", ["| | ID | Before | After |", "| --- | --- | --- | --- |", ...unrequested].join("\n"))
  }
  return { passed, body: [heading, ...sections].join("\n\n") }
}
