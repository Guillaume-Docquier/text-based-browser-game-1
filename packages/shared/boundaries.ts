import path from "node:path"
import type { Settings } from "eslint-plugin-boundaries"
import type { OxlintConfig } from "oxlint"
import { additivePolicies, fileCategory, extendWorkspaceRules, filePath, policy, WorkspaceBoundaries } from "../../linting/boundaries.ts"

const Modules = {
  DOMAIN: { category: "domain" },
  TESTING: { category: "testing" },
  GALAXY_CREATION: { category: "galaxy-creation" },
  TURN_PLANNING: { category: "turn-planning" },
  TURN_RESOLUTION: { category: "turn-resolution" },
} as const

type ModuleName = (typeof Modules)[keyof typeof Modules]["category"]

export function moduleSettings(
  overrides: Partial<Record<ModuleName, { rootFiles: readonly string[]; requirementTest: string }>>,
): Settings & Pick<NonNullable<OxlintConfig["settings"]>, "import/resolver"> {
  const modules = Object.values(Modules).map(({ category }) => {
    const directory = `packages/shared/src/${category}`
    const override = overrides[category]
    return {
      category,
      pattern:
        override === undefined
          ? [`${directory}/**/*`]
          : [
              ...override.rootFiles.map((name) => `${directory}/${name}`),
              `${directory}/${override.requirementTest}`,
              `${directory}/*/**/*`,
            ],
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

export const rules = extendWorkspaceRules(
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
