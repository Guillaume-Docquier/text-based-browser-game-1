import { readFileSync, statSync } from "node:fs"
import path from "node:path"
import { Result } from "@guillaume-docquier/tools-ts"
import { checkCoverage, duplicateRequirementIds, testReportSchema, type CoverageSummary, type Requirement } from "./requirement-coverage.ts"
import { listRepositoryRequirementFiles, readTableRows } from "./requirement-files.ts"

function readRequirementFile(file: string): Requirement[] {
  const rows = readTableRows(readFileSync(file, "utf8").split("\n"), "Requirements")
  if (Result.isFailure(rows)) {
    throw new Error(`${file}: ${rows.error.message}`)
  }
  return rows.value.map((row) => ({ id: row.id, description: row.description, file, line: row.index + 1 }))
}

function readRequirements(scope: string): Result<Requirement[], Error> {
  const files = listRepositoryRequirementFiles()
  if (Result.isFailure(files)) {
    return files
  }
  return Result.tryCatch(() => {
    if (!statSync(scope).isDirectory()) {
      throw new Error(`Expected a requirements directory: ${scope}`)
    }
    const directory = path.resolve(scope) + path.sep
    return files.value.filter((file) => path.resolve(file).startsWith(directory)).flatMap(readRequirementFile)
  })
}

function main(args: string[]): Result<CoverageSummary, Error> {
  const [scope, reportPath] = args
  if (args.length !== 0 && args.length !== 2) {
    return Result.Failure(new Error("Expected no arguments for ID validation, or <package-directory> <vitest-json-report> for coverage."))
  }
  const requirements = readRequirements(scope ?? ".")
  if (Result.isFailure(requirements)) {
    return requirements
  }
  if (reportPath === undefined) {
    return Result.Success({ results: [], errors: duplicateRequirementIds(requirements.value) })
  }
  return Result.tryCatch(() => {
    const report = testReportSchema.parse(JSON.parse(readFileSync(reportPath, "utf8")))
    return checkCoverage(requirements.value, report)
  })
}

const check = main(process.argv.slice(2))
if (Result.isFailure(check)) {
  console.error(check.error.message)
  process.exitCode = 1
} else {
  console.log("## Behavioral requirements\n")
  for (const message of [...check.value.results, ...check.value.errors]) {
    console.log(
      message
        .split(/\r?\n/)
        .map((line) => `    ${line}`)
        .join("\n"),
    )
  }
  if (check.value.errors.length > 0) {
    process.exitCode = 1
  }
}
