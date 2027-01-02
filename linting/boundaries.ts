import path from "node:path"
import type { DependenciesPolicy, Rules, Settings } from "eslint-plugin-boundaries"
import type { OxlintConfig } from "oxlint"

const Projects = {
  BACKEND: { category: "backend", pattern: "packages/backend/**" },
  FRONTEND: { category: "frontend", pattern: "packages/frontend/**" },
  SHARED: { category: "shared", pattern: "packages/shared/**" },
} as const

const Areas = {
  API: { category: "api", pattern: "packages/backend/src/api/**" },
  TURN_PROCESSING: { category: "turn-processing", pattern: "packages/backend/src/turn-processing/**" },
  TURN_RESOLUTION: {
    category: "turn-resolution",
    pattern: "packages/shared/src/turn-resolution/**",
    source: "shared/turn-resolution",
  },
} as const

const Aliases = {
  API_TYPES: { source: "@api-types", file: "packages/backend/src/api/types.ts" },
} as const

type Project = (typeof Projects)[keyof typeof Projects]
type Area = (typeof Areas)[keyof typeof Areas]
type Alias = (typeof Aliases)[keyof typeof Aliases]
type Target = (Project & { readonly source?: string }) | Extract<Area, { source: string }>
type Element = { readonly type: string }
type Policy = Required<Pick<DependenciesPolicy, "from" | "allow" | "disallow">>

const root = path.resolve(import.meta.dirname, "..")

const turnResolutionRestriction = {
  disallow: targets(Areas.TURN_RESOLUTION),
  message: "Only Turn Processing can import Turn Resolution.",
}

const contractAliasRestriction = {
  disallow: aliasTarget(Aliases.API_TYPES),
  message: "The @api-types alias is reserved for the frontend.",
}

const backendPolicies = [
  {
    from: fileCategory(Projects.BACKEND),
    disallow: targets(Projects.FRONTEND),
    message: "The backend cannot depend on the frontend.",
  },
  { from: fileCategory(Projects.BACKEND), ...contractAliasRestriction },
  { from: fileCategory(Projects.BACKEND), ...turnResolutionRestriction },
  { from: fileCategory(Areas.TURN_PROCESSING), allow: targets(Areas.TURN_RESOLUTION) },
] satisfies DependenciesPolicy[]

const frontendPolicies = [
  { from: fileCategory(Projects.FRONTEND), ...turnResolutionRestriction },
  {
    from: fileCategory(Projects.FRONTEND),
    disallow: [...targets(Projects.BACKEND), aliasTarget(Aliases.API_TYPES)],
    message: 'Use import type { ... } from "@api-types" to import named backend contracts.',
  },
  { from: fileCategory(Projects.FRONTEND), allow: namedTypeImports(Aliases.API_TYPES) },
] satisfies DependenciesPolicy[]

const sharedPolicies = [
  {
    from: fileCategory(Projects.SHARED),
    disallow: [...targets(Projects.BACKEND), ...targets(Projects.FRONTEND)],
    message: "The shared package cannot depend on either app.",
  },
  { from: fileCategory(Projects.SHARED), ...contractAliasRestriction },
] satisfies DependenciesPolicy[]

const policies = [...backendPolicies, ...frontendPolicies, ...sharedPolicies] satisfies DependenciesPolicy[]

export const WorkspaceBoundaries = {
  settings: {
    "boundaries/root-path": root,
    "boundaries/flag-as-external": { unresolvableAlias: false, inNodeModules: true },
    "boundaries/files": [...Object.values(Projects), ...Object.values(Areas)],
    "import/resolver": { typescript: { project: path.join(root, "packages/frontend/tsconfig.app.json") } },
  } satisfies Settings & Pick<NonNullable<OxlintConfig["settings"]>, "import/resolver">,
  rules: {
    "boundaries/dependencies": [
      "error",
      {
        default: "allow",
        checkAllOrigins: true,
        checkUnknownLocals: true,
        checkInternals: true,
        policies,
      },
    ],
  } satisfies Pick<Rules, "boundaries/dependencies">,
}

export function fileCategory({ category }: { readonly category: string }): { file: { categories: string } } {
  return { file: { categories: category } }
}

export function filePath(path: string): { file: { path: string } } {
  return { file: { path } }
}

export function element({ type }: Element): { element: { type: string } } {
  return { element: { type } }
}

export function policy({ from, onlyAllow }: { from: NonNullable<DependenciesPolicy["from"]>; onlyAllow: readonly Element[] }): Policy {
  return { from, disallow: { to: { module: { origin: "local" } } }, allow: { to: onlyAllow.map(element) } }
}

export function additivePolicies(policies: readonly Policy[]): DependenciesPolicy[] {
  return [...policies.map(({ from, disallow }) => ({ from, disallow })), ...policies.map(({ from, allow }) => ({ from, allow }))]
}

export function extendWorkspaceRules(packagePolicies: readonly DependenciesPolicy[]): Pick<Rules, "boundaries/dependencies"> {
  const [severity, workspaceDependencies] = WorkspaceBoundaries.rules["boundaries/dependencies"]
  return {
    "boundaries/dependencies": [severity, { ...workspaceDependencies, policies: [...packagePolicies, ...workspaceDependencies.policies] }],
  }
}

function targets(definition: Target): [{ to: ReturnType<typeof fileCategory> }, { dependency: { source: string[] } }] {
  const source = definition.source ?? definition.category
  return [{ to: fileCategory(definition) }, { dependency: { source: [source, `${source}/**`] } }]
}

function aliasTarget({ source }: Alias): { dependency: { source: string } } {
  return { dependency: { source } }
}

function namedTypeImports({ source, file }: Alias): Policy["allow"] {
  return {
    to: filePath(file),
    dependency: { source, kind: "type", nodeKind: "import", specifiers: "*" },
  }
}
