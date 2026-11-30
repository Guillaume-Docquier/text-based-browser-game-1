import path from "node:path"
import { z } from "zod"

export interface Requirement {
  id: string
  description: string
  file: string
  line: number
}

const testCaseSchema = z.object({ title: z.string(), status: z.string() })
export const testReportSchema = z.object({
  testResults: z.array(z.object({ name: z.string(), assertionResults: z.array(testCaseSchema) })),
})

export function duplicateRequirementIds(requirements: Requirement[]): string[] {
  const groups = Map.groupBy(requirements, (requirement) => requirement.id)
  const errors: string[] = []
  for (const [id, rows] of groups) {
    if (rows.length > 1) {
      errors.push(`Duplicate ${id}: ${rows.map((row) => `${row.file}:${row.line}`).join(", ")}`)
    }
  }
  return errors
}

function matchesTitle(title: string, expected: string): boolean {
  return title === expected || (title.startsWith(expected) && /^ \[.+\]$/u.test(title.slice(expected.length)))
}

export type TestReport = z.infer<typeof testReportSchema>
export interface CoverageSummary {
  results: string[]
  errors: string[]
}

function titleAndOutcomeErrors(test: z.infer<typeof testCaseSchema>, row: Requirement): string[] {
  const errors: string[] = []
  const expected = `${row.id} ${row.description}`
  if (!matchesTitle(test.title, expected)) {
    errors.push(`Title mismatch for ${row.id}. Expected: ${expected} | Reported: ${test.title}`)
  }
  if (test.status !== "passed") {
    errors.push(`Requirement case did not pass: ${test.status} | ${test.title}`)
  }
  return errors
}

export function checkCoverage(requirements: Requirement[], report: TestReport): CoverageSummary {
  const byId = new Map(requirements.map((row) => [row.id, row]))
  const linked = new Set<string>()
  const results: string[] = []
  const errors: string[] = []
  const cases = report.testResults.flatMap((suite) => suite.assertionResults.map((test) => ({ test, file: suite.name })))
  for (const { test, file } of cases) {
    const id = /^([A-Z]{2,4}(?:-[A-Z]{2,4})?-\d{4})\b/u.exec(test.title)?.[1]
    if (id === undefined) {
      continue
    }
    const result = `${test.status} | ${test.title}`
    results.push(result)
    const row = byId.get(id)
    if (row === undefined) {
      errors.push(`Unknown requirement ${id} in ${file}: ${result}`)
      continue
    }
    const expectedFile = row.file.replace(/\.requirements\.md$/, ".test.ts")
    if (path.resolve(file) !== path.resolve(expectedFile)) {
      errors.push(`${id} belongs in ${expectedFile}, reported in ${file}.`)
      continue
    }
    linked.add(id)
    errors.push(...titleAndOutcomeErrors(test, row))
  }
  const missing = requirements.filter((row) => !linked.has(row.id))
  errors.push(...missing.map((row) => `Missing test for ${row.id} at ${row.file}:${row.line}`))
  return { results, errors }
}
