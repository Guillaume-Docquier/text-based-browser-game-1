import { readFileSync, writeFileSync } from "node:fs"
import { Result } from "@guillaume-docquier/tools-ts"
import { formatRequirementsFile } from "./src/format-requirements.ts"
import { listRepositoryRequirementFiles } from "./src/requirement-files.ts"

const [mode, ...paths] = process.argv.slice(2)
if (mode !== "--check" && mode !== "--write") {
  console.error("Expected --check or --write")
  process.exit(1)
}

const files = paths.length > 0 ? paths : listRepositoryRequirementFiles(".")
for (const file of files) {
  const source = readFileSync(file, "utf8")
  const formatted = formatRequirementsFile(source)
  if (Result.isFailure(formatted)) {
    console.error(`${file}: ${formatted.error.message}`)
    process.exitCode = 1
    continue
  }
  if (formatted.value === source) {
    continue
  }
  if (mode === "--write") {
    writeFileSync(file, formatted.value)
  } else {
    console.error(`${file}: Needs formatting. Run pnpm format:fix.`)
    process.exitCode = 1
  }
}
