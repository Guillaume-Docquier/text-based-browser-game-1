import { isDeepStrictEqual } from "node:util"
import { Result } from "@guillaume-docquier/tools-ts"
import { Lexer, type Token, type Tokens } from "marked"

function isTable(token: Token): token is Tokens.Table {
  return token.type === "table"
}

export interface RequestedChange {
  operation: "Add" | "Modify" | "Remove"
  id: string
  description: string
}

function columnCount(row: string): number {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/).length
}

function parseRow(row: string, cells: Tokens.TableCell[]): Result<RequestedChange, string> {
  const [operation, id, description] = cells.map((cell) => cell.text)
  if (columnCount(row) !== 3 || description === "") {
    return Result.Failure("Expected three columns and a nonempty Requirement.")
  }
  if (operation === "Add") {
    return /^[A-Z]{2,4}(?:-[A-Z]{2,4})?$/.test(id)
      ? Result.Success({ operation, id, description })
      : Result.Failure("Add requires an ID prefix such as GC or GC-STAR. Omit the number.")
  }
  if ((operation === "Modify" || operation === "Remove") && id !== "") {
    return Result.Success({ operation, id, description })
  }
  return Result.Failure("Use Add with an ID prefix, or Modify or Remove with an existing ID.")
}

function readRequestedRows(table: Tokens.Table): Result<RequestedChange[], string> {
  if (
    !isDeepStrictEqual(
      table.header.map((cell) => cell.text),
      ["Change", "ID", "Requirement"],
    )
  ) {
    return Result.Failure("Expected a table with Change, ID and Requirement columns under ## Behavioral Requirements.")
  }
  const lines = table.raw.trimEnd().split("\n")
  const requests: RequestedChange[] = []
  for (const [index, cells] of table.rows.entries()) {
    const result = parseRow(lines[index + 2], cells)
    if (Result.isFailure(result)) {
      return Result.Failure(`Data row ${index + 1}: ${result.error}`)
    }
    requests.push(result.value)
  }
  return Result.Success(requests)
}

export function readTicketRequirements(body: string): Result<RequestedChange[], string> {
  const tokens = Lexer.lex(body)
  const headings = tokens.filter((token) => token.type === "heading" && token.depth === 2 && token.text === "Behavioral Requirements")
  if (headings.length === 0) {
    return Result.Success([])
  }
  if (headings.length > 1) {
    return Result.Failure("Failed to parse — Found more than one Behavioral Requirements section.")
  }
  return readSectionRequests(contentUnderHeading(tokens, headings[0]))
}

function contentUnderHeading(tokens: Token[], heading: Token): Token[] {
  const afterHeading = tokens.slice(tokens.indexOf(heading) + 1)
  const end = afterHeading.findIndex((token) => token.type === "heading" && token.depth <= 2)
  return afterHeading.slice(0, end === -1 ? undefined : end)
}

function isNotApplicable(section: Token[]): boolean {
  const visible = section.filter((token) => !token.raw.startsWith("<!--")).map((token) => token.raw)
  return visible.join("").trim() === "N/A"
}

function readSectionRequests(section: Token[]): Result<RequestedChange[], string> {
  if (isNotApplicable(section)) {
    return Result.Success([])
  }
  const tables = section.filter(isTable)
  if (tables.length !== 1) {
    return Result.Failure("Failed to parse — Expected a table or N/A under ## Behavioral Requirements.")
  }
  return Result.map(readRequestedRows(tables[0]), { failure: (reason) => `Failed to parse — ${reason}` })
}

function prose(token: Token): string {
  switch (token.type) {
    case "list":
      return token.items.map((item: Tokens.ListItem) => item.tokens.map(prose).join("")).join("\n")
    case "paragraph":
    case "text":
    case "strong":
    case "em":
      return token.tokens?.map(prose).join("") ?? token.raw
    case "link":
      return token.href
    default:
      return "\n"
  }
}

export function linkedTickets(prBody: string, repository: string): string[] {
  const text = Lexer.lex(prBody).map(prose).join("\n")
  const pattern = /\b(?:fixes|part of)[ \t]+(?:https:\/\/github\.com\/([\w-]+\/[\w.-]+)\/issues\/|#)([1-9]\d*)\b/gi
  const paths = Array.from(text.matchAll(pattern), ([, repo, number]) => `${(repo ?? repository).toLowerCase()}/issues/${number}`)
  return [...new Set(paths)]
}
