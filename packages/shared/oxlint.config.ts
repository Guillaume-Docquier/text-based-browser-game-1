import { defineConfig, type OxlintConfig } from "oxlint"
import baseConfig from "../../oxlint.config.ts"
import { moduleSettings, rules } from "./boundaries.ts"

const moduleOverrides = {
  "turn-planning": {
    rootFiles: ["TurnPlan.ts", "planTurn.ts", "planTurn.test.ts"],
    rules: { "boundaries/no-unknown-files": "error" },
  },
  "turn-resolution": {
    rootFiles: ["TurnState.ts", "resolveTurn.ts", "resolveTurn.test.ts"],
    rules: { "boundaries/no-unknown-files": "error" },
  },
  "galaxy-creation": {
    rootFiles: ["GalaxyCreationSettings.ts", "createGalaxy.ts", "createGalaxy.test.ts"],
    rules: { "boundaries/no-unknown-files": "error" },
  },
} as const

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: baseConfig.ignorePatterns,
  settings: moduleSettings(moduleOverrides),
  rules,
  overrides: [
    ...Object.entries(moduleOverrides).map(([moduleName, override]) => ({
      files: [`src/${moduleName}/*`],
      rules: override.rules,
    })),
    {
      files: ["src/galaxy-creation/createGalaxy.test.ts"],
      plugins: ["vitest"],
      rules: { "vitest/valid-title": ["error", { mustMatch: { it: "^GC-(?:[A-Z]{2,4}-)?[0-9]{4} .+" } }] },
    },
  ],
} satisfies OxlintConfig)
