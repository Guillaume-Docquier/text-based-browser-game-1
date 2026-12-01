import { Result } from "@guillaume-docquier/tools-ts"
import { duplicateRequirementIds, readRequirements, readStagedRequirements } from "./src/requirement-files.ts"

function main(args: string[]): Result<string[], Error> {
  const staged = args.length === 1 && args[0] === "--staged"
  if (args.length !== 0 && !staged) {
    return Result.Failure(new Error("Usage: pnpm requirements:validate [--staged]"))
  }
  const requirements = staged ? readStagedRequirements() : readRequirements(".")
  if (Result.isFailure(requirements)) {
    return requirements
  }
  return Result.Success(duplicateRequirementIds(requirements.value))
}

const check = main(process.argv.slice(2))
if (Result.isFailure(check)) {
  console.error(check.error.message)
  process.exitCode = 1
} else if (check.value.length > 0) {
  console.error(check.value.join("\n"))
  process.exitCode = 1
}
