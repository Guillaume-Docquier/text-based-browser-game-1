import { readFileSync, writeFileSync } from "node:fs"
import { Result } from "@guillaume-docquier/tools-ts"
import { listRepositoryRequirementFiles, readTableRows } from "./requirement-files.ts"

export function formatRequirementsFile(source: string): Result<string, SyntaxError> {
  const lines = source.split("\n")
  for (const section of ["Requirements", "Prefixes"] as const) {
    const rows = readTableRows(lines, section)
    if (Result.isFailure(rows)) {
      return rows
    }
    const sorted = rows.value.toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map((row) => lines[row.index].replace(/\r$/, ""))
    for (const [offset, row] of rows.value.entries()) {
      lines[row.index] = sorted[offset] + (lines[row.index].endsWith("\r") ? "\r" : "")
    }
  }
  return Result.Success(lines.join("\n"))
}

function formatFile(file: string, mode: "--check" | "--write"): Result<void, Error> {
  const source = Result.tryCatch(() => readFileSync(file, "utf8"))
  if (Result.isFailure(source)) {
    return source
  }
  const formatted = formatRequirementsFile(source.value)
  if (Result.isFailure(formatted)) {
    return formatted
  }
  if (source.value === formatted.value) {
    return Result.Success(undefined)
  }
  if (mode === "--check") {
    return Result.Failure(new Error("Needs formatting. Run pnpm format:fix."))
  }
  return Result.tryCatch(() => {
    writeFileSync(file, formatted.value)
  })
}

function main(args: string[]): Result<void, string[]> {
  const [mode, ...paths] = args
  if (mode !== "--check" && mode !== "--write") {
    return Result.Failure(["Expected --check or --write"])
  }

  const files = paths.length === 0 ? listRepositoryRequirementFiles() : Result.Success(paths)
  if (Result.isFailure(files)) {
    return Result.Failure([files.error.message])
  }
  const errors: string[] = []
  for (const file of files.value) {
    const result = formatFile(file, mode)
    if (Result.isFailure(result)) {
      errors.push(`${file}: ${result.error.message}`)
    }
  }
  return errors.length === 0 ? Result.Success(undefined) : Result.Failure(errors)
}

if (import.meta.main) {
  const result = main(process.argv.slice(2))
  if (Result.isFailure(result)) {
    console.error(result.error.join("\n"))
    process.exitCode = 1
  }
}
