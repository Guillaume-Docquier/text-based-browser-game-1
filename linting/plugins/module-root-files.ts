import path from "node:path"
import type { RuleTester } from "oxlint/plugins-dev"

type OxlintRule = Parameters<RuleTester["run"]>[1]
type RuleVisitor = ReturnType<NonNullable<OxlintRule["create"]>>

export const moduleRootFiles = {
  meta: { schema: { type: "array", items: { type: "string" }, minItems: 1 } },
  create(context): RuleVisitor {
    return {
      Program(node): void {
        if (!context.options.includes(path.basename(context.filename))) {
          context.report({ node, message: "Move this file into a subdirectory of the module." })
        }
      },
    }
  },
} satisfies OxlintRule
