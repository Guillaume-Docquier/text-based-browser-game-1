import { fileURLToPath } from "node:url"
import { typescript, vitest } from "@guillaume-docquier/oxlint"
import { defineConfig, type OxlintConfig } from "oxlint"
import { WorkspaceBoundaries } from "./linting/boundaries.ts"

const propertyCheckMessage = "Use a switch on the data type's discriminant."
const restrictedProperties = [
  "error",
  { object: "Object", property: "hasOwn", message: propertyCheckMessage },
  { property: "hasOwnProperty", message: propertyCheckMessage },
  { object: "Reflect", property: "has", message: propertyCheckMessage },
] satisfies NonNullable<OxlintConfig["rules"]>[string]

const noVitestFixtures = {
  property: "extend",
  message: "Do not use Vitest custom fixtures because oxlint vitest rules don't support them (see ADR-035).",
}

const allowedComments = {
  prefixes: ["INTENT:", "CONSTRAINT:", "oxlint-disable", "@ts-expect-error"],
  message: "Use a // line comment starting with INTENT:, CONSTRAINT:, oxlint-disable, or @ts-expect-error.",
}

const restrictedSyntax = [
  ...typescript.rules["eslint-js/no-restricted-syntax"],
  { selector: "BinaryExpression[operator='in']", message: "Do not use the 'in' operator, discriminate your data type with a switch case." },
  {
    selector: "ObjectExpression > SpreadElement > LogicalExpression[operator='&&']",
    message: "Use an if statement to set optional properties on a typed object.",
  },
  { selector: "ImportExpression", message: "Use a static import declaration." },
] satisfies NonNullable<OxlintConfig["rules"]>[string]

export default defineConfig({
  extends: [typescript],
  jsPlugins: [fileURLToPath(new URL("./linting/plugins/cosmic-empires-plugin.ts", import.meta.url)), "eslint-plugin-boundaries"],
  settings: WorkspaceBoundaries.settings,
  options: {
    reportUnusedDisableDirectives: "deny",
    denyWarnings: true,
  },
  ignorePatterns: ["*.gen.*"],
  rules: {
    ...WorkspaceBoundaries.rules,
    "cosmic-empires/allowed-comments": ["error", allowedComments],
    "cosmic-empires/no-renamed-imports": "error",
    "eslint-js/no-restricted-syntax": restrictedSyntax,
    "import/no-default-export": "error",
    "no-restricted-globals": ["error", { name: "hasOwnProperty", message: propertyCheckMessage }],
    "no-restricted-properties": restrictedProperties,
  },
  overrides: [
    {
      files: ["**/*.config.*", ".railway/railway.ts", "linting/plugins/**", "**/*.stories.{ts,tsx}", "**/.storybook/**"],
      rules: { "import/no-default-export": "off" },
    },
    {
      files: ["**/*"],
      excludeFiles: ["**/playwright/**/*"],
      rules: {
        "no-restricted-properties": [
          ...restrictedProperties,
          { object: "test", ...noVitestFixtures },
          { object: "it", ...noVitestFixtures },
        ],
      },
    },
    {
      ...vitest,
      files: ["**/*.test.{ts,tsx}"],
      rules: {
        ...vitest.rules,
        "cosmic-empires/allowed-comments": [
          "error",
          {
            prefixes: [...allowedComments.prefixes, "Arrange", "Act", "Assert"],
            message: `${allowedComments.message} Test comments can also start with Arrange, Act, or Assert.`,
          },
        ],
      },
    },
    {
      files: ["**/*.{test,spec}.{ts,tsx}", "**/*.test-d.ts"],
      excludeFiles: ["**/playwright/**"],
      rules: {
        "eslint-js/no-restricted-syntax": [
          ...restrictedSyntax,
          {
            selector: "TryStatement[finalizer]",
            message:
              "Use afterEach for routine or inexpensive cleanup. Use onTestFinished for resources local to one test or expensive cleanup that only a few tests need. Use Explicit Resource Management (`using` and `await using`) in helpers that always need to be cleaned up.",
          },
        ],
      },
    },
    {
      files: ["scripts/**/*"],
      rules: {
        "no-console": "off",
      },
    },
  ],
} satisfies OxlintConfig)
