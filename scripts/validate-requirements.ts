import { duplicateRequirementIds, readRequirements } from "./src/requirement-files.ts"
import { missingRequirementTests } from "./src/requirement-tests.ts"

if (process.argv.length > 2) {
  console.error("Usage: pnpm requirements:validate")
  process.exit(1)
}

const requirements = readRequirements(".")
const errors = [...duplicateRequirementIds(requirements), ...missingRequirementTests(requirements)]
if (errors.length > 0) {
  console.error(errors.join("\n"))
  process.exitCode = 1
}
