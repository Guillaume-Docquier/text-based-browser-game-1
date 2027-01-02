import { defineConfig, type OxlintConfig, type OxlintOverride } from "oxlint"
import baseConfig from "../../oxlint.config.ts"
import { Boundaries } from "./boundaries.ts"

const noRollbackError = {
  group: ["**/TransactionRollbackError", "**/TransactionRollbackError.*"],
  message: "TransactionRollbackError can only be used in *.error.ts files. Use a specific rollback error instead.",
}
const noIntegrationDb = {
  group: ["**/createIntegrationTestDb", "**/createIntegrationTestDb.*"],
  message: "Use createIntegrationTestDb only in *.integration.test.ts files.",
}
const noConcurrencyDb = {
  group: ["**/createConcurrencyTestDb", "**/createConcurrencyTestDb.*"],
  message: "Use createConcurrencyTestDb only in *.concurrency.test.ts files.",
}

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: baseConfig.ignorePatterns,
  settings: Boundaries.settings,
  rules: Boundaries.rules,
  env: {
    node: true,
  },
  plugins: ["vitest"],
  overrides: [
    {
      files: ["src/lib/db/schema.ts"],
      rules: {
        "eslint-js/no-restricted-syntax": [
          ...baseConfig.rules["eslint-js/no-restricted-syntax"],
          {
            selector: "MemberExpression[computed=false][property.name='$type'], MemberExpression[computed=true][property.value='$type']",
            message:
              "Replace inline .$type with the reusable column factory for this domain type. If none exists, create one in its own module. Accept the column name and apply .$type<T>() to the PostgreSQL builder that matches the type's constraints. Keep .notNull() and other table constraints in the table definition.",
          },
        ],
      },
    },
    noRestrictedImports({ files: ["**/*"], patterns: [noIntegrationDb, noConcurrencyDb] }),
    noRestrictedImports({
      files: ["**/*.ts"],
      excludeFiles: ["**/*.error.ts"],
      patterns: [noRollbackError, noIntegrationDb, noConcurrencyDb],
    }),
    noRestrictedImports({ files: ["src/**/*.integration.test.ts"], patterns: [noRollbackError, noConcurrencyDb] }),
    noRestrictedImports({ files: ["src/**/*.concurrency.test.ts"], patterns: [noRollbackError, noIntegrationDb] }),
    noRestrictedImports({
      files: ["src/testing/vitest.integration.setup.ts"],
      patterns: [noRollbackError, noConcurrencyDb, { ...noIntegrationDb, allowImportNames: ["prepareIntegrationTestDb"] }],
    }),
    noRestrictedImports({
      files: ["src/testing/vitest.concurrency.setup.ts"],
      patterns: [noRollbackError, noIntegrationDb, { ...noConcurrencyDb, allowImportNames: ["prepareConcurrencyTestDb"] }],
    }),
    {
      files: ["src/api/**/*.router*.ts"],
      rules: {
        "typescript/no-confusing-void-expression": "off",
      },
    },
    {
      files: ["src/**/*.test-d.ts"],
      rules: {
        // INTENT: Rejected type expressions are asserted with @ts-expect-error, without an expectation call.
        "vitest/expect-expect": "off",
      },
    },
    {
      files: ["src/**/*.ts"],
      excludeFiles: ["src/**/*.test.ts"],
      rules: {
        "no-restricted-globals": [
          ...baseConfig.rules["no-restricted-globals"],
          { name: "Date", message: "Use an injected clock instead." },
        ],
      },
    },
  ],
} satisfies OxlintConfig)

type RestrictedImportPattern = {
  group: string[]
  message: string
  allowImportNames?: string[]
}

function noRestrictedImports({
  patterns,
  ...scope
}: Pick<OxlintOverride, "files" | "excludeFiles"> & { patterns: RestrictedImportPattern[] }): OxlintOverride {
  return {
    ...scope,
    rules: { "no-restricted-imports": ["error", { patterns }] },
  }
}
