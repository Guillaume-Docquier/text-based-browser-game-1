import type { BuildingView, PlanetView } from "@api-types"
import { cn } from "cn"
import { type ReactElement, useState } from "react"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { ScrollArea } from "@/components/scroll-area.tsx"
import { ShipDetails } from "../ships/ShipDetails.tsx"
import { planetClaimState, useStations, type StationEntry } from "../ships/stationedShips.ts"
import { AreaDetails, type ConstructionActions } from "./AreaDetails.tsx"
import { usePlanetConstruction, type Construction } from "./construction/usePlanetConstruction.ts"
import { Hangar } from "./Hangar.tsx"
import { PlanetAttributes } from "./PlanetAttributes.tsx"
import { PlanetSurface } from "./PlanetSurface.tsx"

type PlanetSelection = number | ShipId

type PlanetDetailsProps = { planet: PlanetView; buildings: readonly BuildingView[]; ownerName: string | undefined; onBack: () => void }

export function PlanetDetails({
  planet,
  buildings,
  ownerName,
  onBack,
  actions,
}: PlanetDetailsProps & { actions?: ConstructionActions | undefined }): ReactElement {
  const [pinned, setPinned] = useState<PlanetSelection>()
  const [preview, setPreview] = useState<PlanetSelection>()
  const visible = planet.state === ObservationState.VISIBLE
  const stations = useStations()
  const ships = visible ? (stations.planets.get(planet.id) ?? []) : []

  function select(item: PlanetSelection): void {
    setPreview(undefined)
    setPinned(pinned === item ? undefined : item)
  }

  const pinnedActions = pinned === undefined ? undefined : actions
  const construction = usePlanetConstruction(planet, buildings)

  return (
    <section
      aria-label="Planet details"
      className={cn(
        "@container flex min-w-0 flex-1 flex-col overflow-auto bg-background",
        planet.state === ObservationState.EXPLORED && "brightness-85 grayscale",
      )}
    >
      <div className="grid grow gap-px bg-border @3xl:grid-cols-[2fr_5fr_2fr]">
        <PlanetAttributes planet={planet} ownerName={ownerName} capacity={construction.capacity} used={construction.used} />
        <PlanetSurface
          onBack={onBack}
          planet={planet}
          showBuildPrompt={construction.ownsPlanet}
          contents={construction.contents}
          claim={planetClaimState(ships)}
          selected={typeof pinned === "number" ? pinned : undefined}
          onPreview={setPreview}
          onSelect={select}
        />
        <PlanetInspector
          planet={planet}
          buildings={buildings}
          ships={ships}
          displayed={pinned ?? preview}
          construction={construction}
          actions={pinnedActions}
        />
      </div>
      <div className="grid min-h-40 basis-1/3 grid-cols-2 grid-rows-1 divide-x border-t">
        {visible ? (
          <>
            <Hangar ships={ships} selected={typeof pinned === "string" ? pinned : undefined} onPreview={setPreview} onSelect={select} />
            <section aria-label="Warehouse" className="flex min-h-0 min-w-0 flex-col gap-2 p-5">
              <h2 className="font-heading text-lg font-semibold">Warehouse</h2>
              <ScrollArea className="min-h-0 flex-1" />
            </section>
          </>
        ) : (
          <>
            <UnknownPanel title="Hangar" />
            <UnknownPanel title="Warehouse" />
          </>
        )}
      </div>
    </section>
  )
}

function PlanetInspector({
  planet,
  buildings,
  ships,
  displayed,
  construction,
  actions,
}: {
  planet: PlanetView
  buildings: readonly BuildingView[]
  ships: readonly StationEntry[]
  displayed: PlanetSelection | undefined
  construction: Construction
  actions: ConstructionActions | undefined
}): ReactElement {
  if (planet.state === ObservationState.UNKNOWN) {
    return <UnknownPanel title="Buildings" />
  }
  const displayedShip = ships.find(({ ship }) => ship.id === displayed)
  return (
    <section
      aria-label={displayedShip === undefined ? "Area details" : "Ship details"}
      aria-live="polite"
      className="min-h-24 min-w-0 bg-background p-5"
    >
      {displayedShip !== undefined && <ShipDetails entry={displayedShip} actions={actions} />}
      {typeof displayed === "number" && (
        <>
          <h2 className="font-heading text-xl font-semibold">Area {displayed}</h2>
          <AreaDetails
            key={displayed}
            area={AreaNumber.create(displayed)}
            planet={planet}
            buildings={buildings}
            construction={construction}
            actions={construction.ownsPlanet ? actions : undefined}
          />
        </>
      )}
    </section>
  )
}

function UnknownPanel({ title }: { title: string }): ReactElement {
  return (
    <section aria-label={title} className="min-w-0 bg-background p-5">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">Unknown</p>
    </section>
  )
}
