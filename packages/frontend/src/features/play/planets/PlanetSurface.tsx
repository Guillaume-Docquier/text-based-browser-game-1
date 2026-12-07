import type { Planet, PlayerView, PrivatePlanningState } from "@api-types"
import { type ReactElement, type ReactNode, useState } from "react"
import type { Building, BuildingId } from "shared/domain/world/buildings/Building.ts"
import { BUILDING_DEFINITIONS, type BuildingAction } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { OutputOwnershipSchema, type OutputOwnership } from "shared/domain/world/warehouse.ts"
import { PLANET_BIOME_COLORS } from "../galaxy/star-system/planetBiomeColors.ts"
import { observationLabel } from "../observationLabel.ts"
import { projectedEffects, type PlayerPlanning } from "../planPlayerView.ts"
import { buildingDescription, BUILDING_APPEARANCE } from "./buildingPresentation.ts"
import { ConstructionPanel, type AcceptedBuildingOrder, type BuildingPlanning } from "./ConstructionPanel.tsx"
import { RefineryPanel, type RefineryPlanning } from "./RefineryPanel.tsx"
import { ShipyardPanel } from "./ShipyardPanel.tsx"
import { siteDescription, SurfaceGrid, type SiteBuilding } from "./SurfaceGrid.tsx"

type MinePlanning = {
  outputs: PrivatePlanningState["settings"]["mineOutputs"]
  open: boolean
  pending: boolean
  error: string | undefined
  set: (mineId: BuildingId, output: OutputOwnership) => void
}
type SurfaceProps = {
  planet: Planet
  artwork: string
  navigation?: ReactNode
  buildings: PlayerView["buildings"]
  projection?: PlayerPlanning
  refining?: RefineryPlanning
  mining?: MinePlanning
  planning?: BuildingPlanning
}

export function PlanetSurface({
  planet,
  artwork,
  buildings,
  navigation,
  projection,
  planning,
  mining,
  refining,
}: SurfaceProps): ReactElement {
  const [pinned, setPinned] = useState<number>()
  const [preview, setPreview] = useState<number>()
  const [source, setSource] = useState<BuildingId>()
  const displayed = pinned ?? preview
  const rules = planning?.rules ?? projection?.turnPlan
  const settled = buildings.filter((building) => building.planetId === planet.id)
  const sites = new Map<number, SiteBuilding>(settled.map((building) => [building.site, { type: building.type, status: "Built" }]))
  for (const { effect, status } of projectedEffects(rules, projection?.draft)) {
    if (effect.type === "placeBuilding" && effect.planetId === planet.id) {
      sites.set(effect.site, { type: effect.buildingType, status, conditional: effect.claim !== undefined })
    }
  }
  const building = settled.find((candidate) => candidate.site === displayed)
  const appearance = displayed === undefined ? undefined : sites.get(displayed)
  const definition =
    appearance === undefined ? undefined : (rules?.buildingDefinition(appearance.type) ?? BUILDING_DEFINITIONS[appearance.type])
  const acceptedAtSite = rules?.accepted.find(
    ({ reservations }) => reservations.site?.planetId === planet.id && reservations.site.site === pinned,
  )
  const builders = settled.filter(
    (candidate) => rules?.buildingActions(candidate.id).some((action) => action.type === "construction") === true,
  )
  const builder =
    building ??
    settled.find((candidate) => candidate.id === acceptedAtSite?.reservations.buildingId) ??
    builders.find((candidate) => candidate.id === source) ??
    builders[0]
  const accepted = builder === undefined ? undefined : rules?.accepted.find(({ reservations }) => reservations.buildingId === builder.id)
  const editorKey = `${planning?.turn}-${builder?.id}-${accepted?.order.id ?? "draft"}-${planning?.open}`
  const biomeColor = planet.biome === null ? "var(--muted)" : PLANET_BIOME_COLORS[planet.biome]
  return (
    <>
      <section
        aria-label="Planet surface"
        className="flex min-h-80 min-w-0 flex-col gap-3 p-3"
        style={{ background: `radial-gradient(ellipse, color-mix(in srgb, ${biomeColor} 18%, var(--background)), var(--background))` }}
      >
        {navigation}
        <header className="flex items-center gap-2 px-1">
          <img src={artwork} alt={planet.name} className="size-9 object-contain" />
          <h2 className="font-heading text-lg font-semibold">Planet surface</h2>
          {planet.observation === "remembered" && <span className="text-sm text-muted-foreground">{observationLabel(planet)}</span>}
        </header>
        {planet.observation === "unknown" ? (
          <p className="m-auto text-sm text-muted-foreground">Surface and buildings unknown</p>
        ) : (
          <SurfaceGrid
            count={planet.area}
            buildings={sites}
            pinned={pinned}
            onInspect={setPreview}
            onSelect={(site) => {
              const selected = settled.find((candidate) => candidate.site === site)
              if (selected !== undefined) {
                setSource(builders.find((candidate) => candidate.id === selected.id)?.id)
              }
              setPreview(undefined)
              setPinned(pinned === site ? undefined : site)
            }}
          />
        )}
      </section>
      <section aria-label="Area details" aria-live="polite" className="min-h-24 min-w-0 space-y-4 bg-background p-5 wrap-anywhere">
        {displayed !== undefined && planet.observation !== "unknown" && (
          <>
            <div role="status" aria-label="Selected site">
              <h2 className="font-heading text-xl font-semibold">Hex {displayed + 1}</h2>
              <p className="mt-1 text-sm">{siteDescription(appearance)}</p>
              {definition !== undefined && <p className="mt-1 text-sm text-muted-foreground">{buildingDescription(definition)}</p>}
            </div>
            {building !== undefined && definition?.extractsMetal === true && (
              <MineDetails id={building.id} site={displayed} planet={planet} mining={pinned === undefined ? undefined : mining} />
            )}
            {pinned !== undefined && planning !== undefined && builder !== undefined && (
              <BuildingControls
                key={editorKey}
                builder={builder}
                planet={planet}
                plan={planning}
                target={building === undefined ? displayed : undefined}
                accepted={accepted}
                refining={refining}
              />
            )}
          </>
        )}
      </section>
    </>
  )
}

function BuildingControls({
  builder,
  planet,
  plan,
  target,
  accepted,
  refining,
}: {
  builder: Building
  planet: Planet
  plan: BuildingPlanning
  target: number | undefined
  accepted: AcceptedBuildingOrder | undefined
  refining: RefineryPlanning | undefined
}): ReactElement {
  const [selected, setSelected] = useState<BuildingAction["type"]>()
  const grants =
    accepted === undefined
      ? plan.rules.buildingActions(builder.id)
      : plan.rules.buildingDefinition(builder.type).actions.filter((action) => action.type === accepted.order.payload.type)
  const available = target === undefined ? grants : grants.filter((action) => action.type === "construction")
  const action = available.length === 1 ? available[0] : available.find((choice) => choice.type === selected)
  return (
    <>
      {available.length > 1 && (
        <label className="grid gap-1 text-sm">
          Building action
          <select
            value={selected ?? ""}
            className="rounded border bg-background px-2 py-1.5"
            onChange={(event) => {
              setSelected(available.find((choice) => choice.type === event.target.value)?.type)
            }}
          >
            <option value="">Choose an action</option>
            {available.map((choice) => (
              <option key={choice.type} value={choice.type}>
                {ACTION_NAMES[choice.type]}
              </option>
            ))}
          </select>
        </label>
      )}
      {action?.type === "construction" && (
        <ConstructionPanel builder={builder} action={action} plan={plan} accepted={accepted} target={target} />
      )}
      {action?.type === "shipbuilding" && <ShipyardPanel yard={builder} action={action} planet={planet} plan={plan} accepted={accepted} />}
      {action?.type === "refining" && refining !== undefined && (
        <RefineryPanel
          buildingName={BUILDING_APPEARANCE[builder.type].name}
          id={builder.id}
          site={builder.site}
          plan={refining}
          recipe={action.recipe}
        />
      )}
    </>
  )
}

const ACTION_NAMES = { construction: "Construction", shipbuilding: "Shipbuilding", refining: "Refining" } satisfies Record<
  BuildingAction["type"],
  string
>

function MineDetails({
  id,
  site,
  planet,
  mining,
}: {
  id: BuildingId
  site: number
  planet: Exclude<Planet, { observation: "unknown" }>
  mining: MinePlanning | undefined
}): ReactElement {
  return (
    <section aria-label="Mine" className="space-y-2 border-t pt-3 text-sm">
      <h3 className="font-heading font-semibold">Mine · Hex {site + 1}</h3>
      <p>
        Capacity {planet.metalProduction} metal per turn ·{" "}
        {planet.remainingMetalDeposit === 0 ? "Deposit exhausted" : `${planet.remainingMetalDeposit} remaining in deposit`}
      </p>
      {mining !== undefined && (
        <label className="grid gap-1">
          Mine output
          <select
            className="min-w-0 rounded border bg-background px-2 py-1.5"
            disabled={!mining.open || mining.pending}
            value={mining.outputs.find((o) => o.mineId === id)?.output ?? "owner"}
            onChange={(event) => {
              mining.set(id, OutputOwnershipSchema.parse(event.target.value))
            }}
          >
            {OutputOwnershipSchema.options.map((output) => (
              <option key={output} value={output}>
                {output === "owner" ? "Owned" : "Public"}
              </option>
            ))}
          </select>
        </label>
      )}
      {mining !== undefined && <p className="text-muted-foreground">Applies to future production.</p>}
      {mining?.error !== undefined && <p role="alert">{mining.error}</p>}
    </section>
  )
}
