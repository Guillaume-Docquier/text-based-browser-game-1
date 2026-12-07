import path from "node:path"
import type { Settings } from "eslint-plugin-boundaries"
import type { OxlintConfig, OxlintOverride } from "oxlint"
import { additivePolicies, fileCategory, extendWorkspaceRules, filePath, policy, WorkspaceBoundaries } from "../../linting/boundaries.ts"

const Modules = {
  DOMAIN: { category: "domain" },
  TESTING: { category: "testing" },
  GALAXY_CREATION: { category: "galaxy-creation" },
  TURN_PLANNING: { category: "turn-planning" },
  TURN_RESOLUTION: { category: "turn-resolution" },
} as const

type ModuleName = (typeof Modules)[keyof typeof Modules]["category"]

type RestrictedModule = { rootFiles: readonly string[]; suite: string; prefix: string }

const restrictedModules = {
  "turn-planning": {
    rootFiles: ["TurnPlan.ts", "planTurn.ts"],
    suite: "planTurn.test.ts",
    prefix: "TP",
  },
  "turn-resolution": {
    rootFiles: ["TurnState.ts", "resolveTurn.ts"],
    suite: "resolveTurn.test.ts",
    prefix: "TR",
  },
  "galaxy-creation": {
    rootFiles: ["GalaxyCreationSettings.ts", "createGalaxy.ts"],
    suite: "createGalaxy.test.ts",
    prefix: "GC",
  },
} as const satisfies Partial<Record<ModuleName, RestrictedModule>>

function classifySharedFiles(
  overrides: Partial<Record<ModuleName, RestrictedModule>>,
): Settings & Pick<NonNullable<OxlintConfig["settings"]>, "import/resolver"> {
  const modules = Object.values(Modules).map(({ category }) => {
    const directory = `packages/shared/src/${category}`
    const override = overrides[category]
    return {
      category,
      pattern:
        override === undefined
          ? [`${directory}/**/*`]
          : [...override.rootFiles.map((name) => `${directory}/${name}`), `${directory}/${override.suite}`, `${directory}/*/**/*`],
    }
  })
  return {
    ...WorkspaceBoundaries.settings,
    "import/resolver": { typescript: { project: path.resolve(import.meta.dirname, "tsconfig.package.json") } },
    "boundaries/files": [
      ...WorkspaceBoundaries.settings["boundaries/files"].filter(({ category }) => category !== "shared"),
      {
        category: "shared",
        pattern: [
          "packages/shared/*",
          "packages/shared/!(src)/**",
          "packages/shared/src/*",
          `packages/shared/src/!(${modules.map(({ category }) => category).join("|")})/**`,
          ...modules.flatMap(({ pattern }) => pattern),
        ],
      },
      ...modules,
    ],
  }
}

const sharedImportRules = extendWorkspaceRules(
  additivePolicies([
    policy({ from: filePath("packages/shared/**/*.{stub,test}.ts"), onlyAllow: [Modules.TESTING] }),
    policy({ from: fileCategory(Modules.DOMAIN), onlyAllow: [Modules.DOMAIN] }),
    policy({ from: fileCategory(Modules.TESTING), onlyAllow: [Modules.TESTING, Modules.DOMAIN] }),
    policy({ from: fileCategory(Modules.GALAXY_CREATION), onlyAllow: [Modules.GALAXY_CREATION, Modules.DOMAIN] }),
    policy({ from: fileCategory(Modules.TURN_PLANNING), onlyAllow: [Modules.TURN_PLANNING, Modules.DOMAIN] }),
    policy({
      from: fileCategory(Modules.TURN_RESOLUTION),
      onlyAllow: [Modules.TURN_RESOLUTION, Modules.TURN_PLANNING, Modules.DOMAIN],
    }),
  ]),
)

export const Boundaries = {
  settings: classifySharedFiles(restrictedModules),
  rules: sharedImportRules,
  overrides: Object.keys(restrictedModules).map((moduleName): OxlintOverride => ({
    files: [`src/${moduleName}/*`],
    rules: { "boundaries/no-unknown-files": "error" },
  })),
}

export const requirementSuites = Object.entries(restrictedModules).map(([moduleName, { suite, prefix }]) => ({
  file: `src/${moduleName}/${suite}`,
  prefix,
}))
