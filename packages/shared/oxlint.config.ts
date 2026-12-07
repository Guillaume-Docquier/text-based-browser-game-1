import { defineConfig, type OxlintConfig, type OxlintOverride } from "oxlint"
import baseConfig from "../../oxlint.config.ts"
import { Boundaries, requirementSuites } from "./boundaries.ts"

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: baseConfig.ignorePatterns,
  settings: Boundaries.settings,
  rules: Boundaries.rules,
  overrides: [
    ...Boundaries.overrides,
    ...requirementSuites.map(({ file, prefix }): OxlintOverride => ({
      files: [file],
      plugins: ["vitest"],
      rules: { "vitest/valid-title": ["error", { mustMatch: { it: `^${prefix}-(?:[A-Z]{2,4}-)?[0-9]{4} .+` } }] },
    })),
  ],
} satisfies OxlintConfig)
