import type { BuildingView, PlanetView, ResourceView } from "@api-types"
import { Tabs } from "@base-ui/react/tabs"
import { cn } from "cn"
import type { ReactElement, ReactNode } from "react"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { PlayHeading } from "../components/PlayHeading.tsx"
import { PLANET_BIOME_COLORS } from "../galaxy/star-system/planetBiomeColors.ts"
import { planetName } from "../observationLabel.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { ShipDetails } from "../ships/ShipDetails.tsx"
import { planetClaimState, useStations, type StationEntry } from "../ships/stationedShips.ts"
import { AreaDetails, type ConstructionActions } from "./AreaDetails.tsx"
import { usePlanetConstruction, type Construction } from "./construction/usePlanetConstruction.ts"
import { Hangar } from "./Hangar.tsx"
import { PlanetAttributes } from "./PlanetAttributes.tsx"
import { planetOutput } from "./planetOutput.ts"
import { PlanetSurface } from "./PlanetSurface.tsx"
import { PlanetViewTabs } from "./PlanetViewTabs.tsx"
import { usePlanetSelection, type PlanetSelection } from "./usePlanetSelection.ts"
import { RESOURCE_NAMES, Warehouse } from "./Warehouse.tsx"

type PlanetDetailsProps = { planet: PlanetView; buildings: readonly BuildingView[]; ownerName: string | undefined; onBack: () => void }

export function PlanetDetails({
  planet,
  buildings,
  ownerName,
  onBack,
  actions,
}: PlanetDetailsProps & { actions?: ConstructionActions | undefined }): ReactElement {
  const inventory = usePlanetInventory(planet)
  const { visible, ships } = inventory

  return (
    <section aria-label="Planet details" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <PlayHeading title={planetName(planet)} subtitle={planetOwnerLabel(planet, ownerName)} />
      <Tabs.Root
        defaultValue="surface"
        className={cn(
          "flex min-h-0 flex-1 flex-col pt-[var(--hud,76px)]",
          planet.state === ObservationState.EXPLORED && "brightness-85 grayscale",
        )}
        style={{ background: planetGlow(planet) }}
      >
        <PlanetViewTabs onBack={onBack} counts={visible ? { ships: ships.length, transfers: 0 } : undefined} />
        <PlanetSurfacePanel planet={planet} buildings={buildings} actions={actions} {...inventory} />
        <Tabs.Panel value="ships" className="ml-[var(--dock,0px)] min-h-0 flex-1 overflow-auto p-5">
          <PlanetShips ships={ships} visible={visible} />
        </Tabs.Panel>
        <Tabs.Panel value="logistics" className="ml-[var(--dock,0px)] min-h-0 flex-1 overflow-auto p-5">
          <PlanetLogistics visible={visible} />
        </Tabs.Panel>
      </Tabs.Root>
    </section>
  )
}

type PlanetInventory = { visible: boolean; ships: readonly StationEntry[]; inventory: readonly ResourceView[] }

function PlanetSurfacePanel({
  planet,
  buildings,
  visible,
  ships,
  inventory,
  actions,
}: PlanetInventory & {
  planet: PlanetView
  buildings: readonly BuildingView[]
  actions: ConstructionActions | undefined
}): ReactElement {
  const selection = usePlanetSelection()
  const construction = usePlanetConstruction(planet, buildings)

  return (
    <Tabs.Panel value="surface" className="@container flex min-h-0 flex-1 flex-col overflow-auto">
      <div className="relative grid grow gap-5 p-5 @3xl:min-h-88 @3xl:basis-0 @3xl:grid-cols-[clamp(14rem,27%,24rem)_minmax(0,1fr)_clamp(14rem,27%,24rem)] @3xl:grid-rows-1">
        <div className="ml-[var(--dock,0px)] flex min-h-0 min-w-0 flex-col">
          <PlanetAttributes
            output={planetOutput(planet, buildings)}
            planet={planet}
            capacity={construction.capacity}
            used={construction.used}
          />
        </div>
        <PlanetSurface
          planet={planet}
          showBuildPrompt={construction.ownsPlanet}
          contents={construction.contents}
          claim={planetClaimState(ships)}
          {...selection.surface}
        />
        <div
          className={cn(
            "ml-[var(--dock,0px)] min-h-0 min-w-0 rounded-xl shadow-xl @3xl:ml-0 @3xl:w-full @3xl:max-w-84 @3xl:justify-self-end",
            !selection.pinned &&
              (selection.displayed?.kind === "ship" || selection.displayed?.kind === "resource") &&
              "@max-3xl:pointer-events-none @max-3xl:absolute @max-3xl:inset-x-5 @max-3xl:bottom-5",
          )}
        >
          <PlanetInspector
            planet={planet}
            buildings={buildings}
            ships={ships}
            inventory={inventory}
            displayed={selection.displayed}
            construction={construction}
            actions={selection.pinned ? actions : undefined}
          />
        </div>
      </div>
      <div className="grid min-h-40 basis-1/3 grid-cols-2 grid-rows-1 divide-x border-t bg-background [&>:first-child]:pl-7 max-sm:[&>:first-child]:pl-2 [@media(max-height:520px)]:[&>:first-child]:pl-[calc(var(--dock,0px)+1.25rem)]">
        {visible ? (
          <>
            <Hangar ships={ships} {...selection.hangar} />
            <Warehouse inventory={inventory} {...selection.warehouse} />
          </>
        ) : (
          <>
            <UnknownPanel title="Hangar" />
            <UnknownPanel title="Warehouse" />
          </>
        )}
      </div>
    </Tabs.Panel>
  )
}

function PlanetShips({ ships, visible }: { ships: readonly StationEntry[]; visible: boolean }): ReactElement {
  return (
    <>
      <h2 className="text-xl font-semibold">Stationed ships</h2>
      {ships.length === 0 ? (
        <p className="mt-2 text-muted-foreground">{visible ? "No stationed ships" : "Unknown"}</p>
      ) : (
        <ul className="mt-4 divide-y rounded-xl border bg-card">
          {ships.map(({ ship, name, ownerName }) => (
            <li key={ship.id} className="flex justify-between gap-4 px-5 py-3">
              {name}
              <span className="text-muted-foreground">{ownerName}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function PlanetLogistics({ visible }: { visible: boolean }): ReactElement {
  return (
    <>
      <h2 className="text-xl font-semibold">Cargo transfers</h2>
      <p className="mt-2 text-muted-foreground">{visible ? "No pending transfers" : "Unknown"}</p>
    </>
  )
}

function usePlanetInventory(planet: PlanetView): PlanetInventory {
  const visible = planet.state === ObservationState.VISIBLE
  const { worldView } = usePlayGameContext()
  const inventory = visible ? worldView.inventory.filter((resource) => resource.planetId === planet.id) : []
  const stations = useStations()
  const ships = visible ? (stations.planets.get(planet.id) ?? []) : []
  return { visible, ships, inventory }
}

function planetOwnerLabel(planet: PlanetView, ownerName: string | undefined): string {
  if (planet.state === ObservationState.UNKNOWN) {
    return "Unknown owner"
  }
  return ownerName === undefined ? "Unclaimed" : `Owned by ${ownerName}`
}

function planetGlow(planet: PlanetView): string {
  if (planet.state === ObservationState.UNKNOWN) {
    return "radial-gradient(ellipse at 50% 38%, #0c1320, #04070d)"
  }
  return `radial-gradient(ellipse at 50% 38%, color-mix(in srgb, ${PLANET_BIOME_COLORS[planet.biome]} 22%, var(--background)), var(--background))`
}

function PlanetInspector({
  planet,
  buildings,
  ships,
  inventory,
  displayed,
  construction,
  actions,
}: {
  planet: PlanetView
  buildings: readonly BuildingView[]
  ships: readonly StationEntry[]
  inventory: readonly ResourceView[]
  displayed: PlanetSelection | undefined
  construction: Construction
  actions: ConstructionActions | undefined
}): ReactElement {
  if (planet.state === ObservationState.UNKNOWN) {
    return (
      <InspectorPanel label="Buildings">
        <h2 className="font-heading text-lg font-semibold">Buildings</h2>
        <p className="mt-2 text-sm text-muted-foreground">Unknown</p>
      </InspectorPanel>
    )
  }
  if (displayed === undefined) {
    return <InspectorPanel label="Area details" />
  }
  if (displayed.kind === "ship") {
    const entry = ships.find(({ ship }) => ship.id === displayed.id)
    return <InspectorPanel label="Ship details">{entry !== undefined && <ShipDetails entry={entry} actions={actions} />}</InspectorPanel>
  }
  if (displayed.kind === "resource") {
    const resource = inventory.find((item) => item.id === displayed.id)
    return (
      <InspectorPanel label="Resource details">
        {resource !== undefined && <h2 className="font-heading text-xl font-semibold">{RESOURCE_NAMES[resource.type]}</h2>}
      </InspectorPanel>
    )
  }
  return (
    <InspectorPanel label="Area details">
      <h2 className="font-heading text-xl font-semibold">Area {displayed.id}</h2>
      <AreaDetails
        key={displayed.id}
        area={AreaNumber.create(displayed.id)}
        planet={planet}
        buildings={buildings}
        construction={construction}
        actions={construction.ownsPlanet ? actions : undefined}
      />
    </InspectorPanel>
  )
}

function InspectorPanel({ label, children }: { label: string; children?: ReactNode }): ReactElement {
  return (
    <section
      aria-label={label}
      aria-live="polite"
      className="rounded-xl border bg-card p-5 text-card-foreground @max-3xl:empty:border-0 @max-3xl:empty:p-0 @3xl:h-full @3xl:overflow-y-auto"
    >
      {children}
    </section>
  )
}

function UnknownPanel({ title }: { title: string }): ReactElement {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col bg-background p-5">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <p className="grid flex-1 place-items-center text-3xl text-muted-foreground">?</p>
    </section>
  )
}
