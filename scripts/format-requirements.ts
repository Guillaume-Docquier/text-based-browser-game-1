import { readFileSync, writeFileSync } from "node:fs"
import { Result } from "@guillaume-docquier/tools-ts"
import { formatRequirementsFile } from "./src/format-requirements.ts"
import { listRepositoryRequirementFiles } from "./src/requirement-files.ts"

function formatFile(file: string, mode: "--check" | "--write"): Result<void, Error> {
  const source = Result.tryCatch(() => readFileSync(file, "utf8"))
  if (Result.isFailure(source)) {
    return source
  }
  const formatted = formatRequirementsFile(source.value)
  if (Result.isFailure(formatted)) {
    return formatted
  }
  if (source.value === formatted.value) {
    return Result.Success(undefined)
  }
  if (mode === "--check") {
    return Result.Failure(new Error("Needs formatting. Run pnpm format:fix."))
  }
  return Result.tryCatch(() => {
    writeFileSync(file, formatted.value)
  })
}

function main(args: string[]): Result<void, string[]> {
  const [mode, ...paths] = args
  if (mode !== "--check" && mode !== "--write") {
    return Result.Failure(["Expected --check or --write"])
  }

  const files = paths.length === 0 ? listRepositoryRequirementFiles() : Result.Success(paths)
  if (Result.isFailure(files)) {
    return Result.Failure([files.error.message])
  }
  const errors: string[] = []
  for (const file of files.value) {
    const result = formatFile(file, mode)
    if (Result.isFailure(result)) {
      errors.push(`${file}: ${result.error.message}`)
    }
  }
  return errors.length === 0 ? Result.Success(undefined) : Result.Failure(errors)
}

if (import.meta.main) {
  const result = main(process.argv.slice(2))
  if (Result.isFailure(result)) {
    console.error(result.error.join("\n"))
    process.exitCode = 1
  }
}
