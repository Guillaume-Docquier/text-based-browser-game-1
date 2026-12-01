import { readFileSync } from "node:fs"
import { checkCoverage, testReportSchema } from "./src/requirement-coverage.ts"
import { readRequirements } from "./src/requirement-files.ts"

const args = process.argv.slice(2)
if (args.length !== 2) {
  console.error("Usage: pnpm requirements:coverage <package-directory> <vitest-json-report>")
  process.exit(1)
}

const [scope, reportPath] = args
const requirements = readRequirements(scope)
const report = testReportSchema.parse(JSON.parse(readFileSync(reportPath, "utf8")))
const { results, errors } = checkCoverage(requirements, report)

console.log("## Behavioral requirements\n")
for (const message of [...results, ...errors]) {
  console.log(`    ${message.replaceAll(/\r?\n/g, "\n    ")}`)
}
if (errors.length > 0) {
  process.exitCode = 1
}
