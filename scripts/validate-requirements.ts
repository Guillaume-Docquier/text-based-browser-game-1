import { Result } from "@guillaume-docquier/tools-ts"
import { duplicateRequirementIds, readRequirements } from "./src/requirement-files.ts"

function main(args: string[]): Result<string[], Error> {
  if (args.length !== 0) {
    return Result.Failure(new Error("Usage: pnpm requirements:validate"))
  }
  const requirements = readRequirements(".")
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
