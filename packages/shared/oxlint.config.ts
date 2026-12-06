import { defineConfig, type OxlintConfig, type OxlintOverride } from "oxlint"
import baseConfig from "../../oxlint.config.ts"
import { moduleSettings, rules } from "./boundaries.ts"

const moduleOverrides = {
  "turn-planning": {
    rootFiles: ["TurnPlan.ts", "planTurn.ts"],
    requirementTest: "planTurn.test.ts",
    prefix: "TP",
    rules: { "boundaries/no-unknown-files": "error" },
  },
  "turn-resolution": {
    rootFiles: ["TurnState.ts", "resolveTurn.ts"],
    requirementTest: "resolveTurn.test.ts",
    prefix: "TR",
    rules: { "boundaries/no-unknown-files": "error" },
  },
  "galaxy-creation": {
    rootFiles: ["GalaxyCreationSettings.ts", "createGalaxy.ts"],
    requirementTest: "createGalaxy.test.ts",
    prefix: "GC",
    rules: { "boundaries/no-unknown-files": "error" },
  },
} as const

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: baseConfig.ignorePatterns,
  settings: moduleSettings(moduleOverrides),
  rules,
  overrides: Object.entries(moduleOverrides).flatMap(([moduleName, override]): OxlintOverride[] => [
    {
      files: [`src/${moduleName}/*`],
      rules: override.rules,
    },
    {
      files: [`src/${moduleName}/${override.requirementTest}`],
      plugins: ["vitest"],
      rules: { "vitest/valid-title": ["error", { mustMatch: { it: `^${override.prefix}-(?:[A-Z]{2,4}-)?[0-9]{4} .+` } }] },
    },
  ]),
} satisfies OxlintConfig)
