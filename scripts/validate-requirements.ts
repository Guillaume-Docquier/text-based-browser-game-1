import { duplicateRequirementIds, readRequirements } from "./src/requirement-files.ts"
import { requirementTestErrors } from "./src/requirement-tests.ts"

const requirements = readRequirements(".")
const errors = [...duplicateRequirementIds(requirements), ...requirementTestErrors(requirements)]
if (errors.length > 0) {
  console.error(errors.join("\n"))
  process.exitCode = 1
}
