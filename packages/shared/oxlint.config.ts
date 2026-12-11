import { defineConfig, type OxlintConfig, type OxlintOverride } from "oxlint"
import baseConfig from "../../oxlint.config.ts"
import { Boundaries, restrictedModules } from "./boundaries.ts"

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: baseConfig.ignorePatterns,
  settings: Boundaries.settings,
  rules: Boundaries.rules,
  overrides: [
    {
      files: ["src/game-rules/buildings/ConstructionRules.test.ts"],
      plugins: ["vitest"],
      rules: { "vitest/valid-title": ["error", { mustMatch: { it: "^(?:TR-BLD-[0-9]{4} |should\\b)" } }] },
    },
    ...restrictedModules.flatMap(({ pattern, rootFiles, suite, prefix }): OxlintOverride[] => [
      {
        files: [`${pattern}/*`],
        rules: { "cosmic-empires/module-root-files": ["error", ...rootFiles, suite] },
      },
      {
        files: [`${pattern}/${suite}`],
        plugins: ["vitest"],
        rules: { "vitest/valid-title": ["error", { mustMatch: { it: `^${prefix}-(?:[A-Z]{2,4}-)?[0-9]{4} .+` } }] },
      },
    ]),
  ],
} satisfies OxlintConfig)
