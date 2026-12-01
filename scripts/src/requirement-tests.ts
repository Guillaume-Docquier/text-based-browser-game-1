import { existsSync, readFileSync } from "node:fs"
import { parseSync, Visitor, type CallExpression } from "oxc-parser"
import type { Requirement } from "./requirement-files.ts"

function isEachDeclaration(callee: CallExpression["callee"]): boolean {
  const each = callee.type === "CallExpression" ? callee.callee : callee.type === "TaggedTemplateExpression" ? callee.tag : undefined
  return (
    each?.type === "MemberExpression" &&
    !each.computed &&
    each.object.type === "Identifier" &&
    each.object.name === "it" &&
    each.property.name === "each"
  )
}

function literalTitle(argument: CallExpression["arguments"][number]): string | undefined {
  if (argument?.type === "Literal" && typeof argument.value === "string") {
    return argument.value
  }
  if (argument?.type === "TemplateLiteral" && argument.expressions.length === 0) {
    return argument.quasis[0].value.cooked ?? undefined
  }
  return undefined
}

interface TestTitle {
  title: string
  each: boolean
}

function testDeclarationTitle({ callee, arguments: args }: CallExpression): TestTitle | undefined {
  const each = isEachDeclaration(callee)
  if (!each && !(callee.type === "Identifier" && callee.name === "it")) {
    return undefined
  }
  const title = literalTitle(args[0])
  return title !== undefined && args.length >= 2 ? { title, each } : undefined
}

function declaredTestTitles(file: string): TestTitle[] {
  if (!existsSync(file)) {
    return []
  }
  const { program, errors } = parseSync(file, readFileSync(file, "utf8"))
  if (errors.length > 0) {
    throw new SyntaxError(`${file}: ${errors[0].message}`)
  }
  const titles: TestTitle[] = []
  new Visitor({
    CallExpression(call): void {
      const declaration = testDeclarationTitle(call)
      if (declaration !== undefined) {
        titles.push(declaration)
      }
    },
  }).visit(program)
  return titles
}

function matchesRequirement({ title, each }: TestTitle, expected: string): boolean {
  return title === expected || (each && title.startsWith(expected) && /^ \[.+\]$/u.test(title.slice(expected.length)))
}

export function missingRequirementTests(requirements: Requirement[]): string[] {
  const missing: string[] = []
  for (const [file, rows] of Map.groupBy(requirements, (row) => row.file)) {
    const testFile = file.replace(/\.requirements\.md$/, ".test.ts")
    const titles = declaredTestTitles(testFile)
    for (const row of rows) {
      const expected = `${row.id} ${row.description}`
      if (!titles.some((test) => matchesRequirement(test, expected))) {
        missing.push(`${file}:${row.line}: Missing test for "${expected}" in ${testFile}`)
      }
    }
  }
  return missing
}
