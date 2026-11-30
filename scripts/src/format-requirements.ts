import { Result } from "@guillaume-docquier/tools-ts"
import { readTableRows } from "./requirement-files.ts"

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
