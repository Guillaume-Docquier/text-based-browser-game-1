import { readFileSync } from "node:fs"
import { Result } from "@guillaume-docquier/tools-ts"
import { checkCoverage, testReportSchema, type CoverageSummary } from "./src/requirement-coverage.ts"
import { readRequirements } from "./src/requirement-files.ts"

function main(args: string[]): Result<CoverageSummary, Error> {
  if (args.length !== 2) {
    return Result.Failure(new Error("Usage: pnpm requirements:coverage <package-directory> <vitest-json-report>"))
  }
  const [scope, reportPath] = args
  const requirements = readRequirements(scope)
  if (Result.isFailure(requirements)) {
    return requirements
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
