import { duplicateRequirementIds, readRequirements } from "./src/requirement-files.ts"

if (process.argv.length > 2) {
  console.error("Usage: pnpm requirements:validate")
  process.exit(1)
}

const duplicates = duplicateRequirementIds(readRequirements("."))
if (duplicates.length > 0) {
  console.error(duplicates.join("\n"))
  process.exitCode = 1
}
