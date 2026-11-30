import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { Result } from "@guillaume-docquier/tools-ts"

export function listRepositoryRequirementFiles(): Result<string[], Error> {
  return Result.tryCatch(() => {
    const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ":(top)*.requirements.md"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
    return files.split("\0").filter((file) => existsSync(file))
  })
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
