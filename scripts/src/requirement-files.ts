import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { Result } from "@guillaume-docquier/tools-ts"

export function listRepositoryRequirementFiles(scope: string): string[] {
  const output = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "*.requirements.md"], {
    cwd: scope,
    encoding: "utf8",
  })
  return output
    .split("\0")
    .filter(Boolean)
    .map((file) => path.join(scope, file))
    .filter((file) => existsSync(file))
}

interface TableRow {
  id: string
  description: string
  index: number
}

export function readTableRows(lines: string[], section: "Requirements" | "Prefixes"): Result<TableRow[], SyntaxError> {
  const heading = lines.findIndex((line) => line.trimEnd() === `## ${section}`)
  if (heading === -1 && section === "Prefixes") {
    return Result.Success([])
  }
  const column = section === "Requirements" ? "Requirement" : "Stands for"
  const tableHeader = new RegExp(`^\\s*\\|?\\s*ID\\s*\\|\\s*${column}\\s*\\|?\\s*$`)
  let header = heading + 1
  while (lines[header]?.trim() === "") {
    header++
  }
  if (heading === -1 || !tableHeader.test(lines[header]) || !/^\s*\|?\s*:?-+:?\s*\|\s*:?-+:?\s*\|?\s*$/.test(lines[header + 1])) {
    return Result.Failure(new SyntaxError(`Missing the ID and ${column} table under ## ${section}.`))
  }

  const rows: TableRow[] = []
  for (let index = header + 2; index < lines.length; index++) {
    const cells = /^\s*\|?\s*([^|\s][^|]*)\|(.+?)\|?\s*$/.exec(lines[index].trimEnd())
    if (cells === null) {
      if (lines[index].trimStart().startsWith("|")) {
        return Result.Failure(new SyntaxError(`Malformed ${section} row at line ${index + 1}.`))
      }
      break
    }
    rows.push({ id: cells[1].trimEnd(), description: cells[2].trim().replaceAll("\\|", "|"), index })
  }
  return Result.Success(rows)
}

export interface Requirement {
  id: string
  description: string
  file: string
  line: number
}

export function parseRequirementFile(file: string, source: string): Requirement[] {
  const rows = readTableRows(source.split("\n"), "Requirements")
  if (Result.isFailure(rows)) {
    throw new Error(`${file}: ${rows.error.message}`)
  }
  return rows.value.map((row) => ({ id: row.id, description: row.description, file, line: row.index + 1 }))
}

export function readRequirements(scope: string): Requirement[] {
  return listRepositoryRequirementFiles(scope).flatMap((file) => parseRequirementFile(file, readFileSync(file, "utf8")))
}

export function duplicateRequirementIds(requirements: Requirement[]): string[] {
  const groups = Map.groupBy(requirements, (requirement) => requirement.id)
  const errors: string[] = []
  for (const [id, rows] of groups) {
    if (rows.length > 1) {
      errors.push(`Duplicate ${id}: ${rows.map((row) => `${row.file}:${row.line}`).join(", ")}`)
    }
  }
  return errors
}
