import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { Result } from "@guillaume-docquier/tools-ts"

function listRequirementPaths(options: string[]): string[] {
  const files = execFileSync("git", ["ls-files", "-z", "--cached", ...options, "--", ":(top)*.requirements.md"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
  return files.split("\0").filter((file) => file.length > 0)
}

export function listRepositoryRequirementFiles(): Result<string[], Error> {
  return Result.tryCatch(() => listRequirementPaths(["--others", "--exclude-standard"]).filter((file) => existsSync(file)))
}

export interface TableRow {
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

function parseRequirementFile(file: string, source: string): Requirement[] {
  const rows = readTableRows(source.split("\n"), "Requirements")
  if (Result.isFailure(rows)) {
    throw new Error(`${file}: ${rows.error.message}`)
  }
  return rows.value.map((row) => ({ id: row.id, description: row.description, file, line: row.index + 1 }))
}

export function readStagedRequirements(): Result<Requirement[], Error> {
  return Result.tryCatch(() =>
    listRequirementPaths([]).flatMap((file) => parseRequirementFile(file, execFileSync("git", ["show", `:${file}`], { encoding: "utf8" }))),
  )
}

export function readRequirements(scope: string): Result<Requirement[], Error> {
  const files = listRepositoryRequirementFiles()
  if (Result.isFailure(files)) {
    return files
  }
  return Result.tryCatch(() => {
    if (!statSync(scope).isDirectory()) {
      throw new Error(`Expected a requirements directory: ${scope}`)
    }
    const directory = path.resolve(scope) + path.sep
    return files.value
      .filter((file) => path.resolve(file).startsWith(directory))
      .flatMap((file) => parseRequirementFile(file, readFileSync(file, "utf8")))
  })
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
