import type { Building, Planet } from "@api-types"
import { ArrowLeft } from "lucide-react"
import { type ReactElement, useState } from "react"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { Button } from "@/components/button.tsx"
import { PLANET_BIOME_COLORS } from "@/features/play/galaxy/star-system/planetBiomeColors.ts"
import { BuildingTraitItems } from "./building-traits/BuildingTraitItems.tsx"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"
import { ConstructionEditor } from "./ConstructionEditor.tsx"
import { metalProduction, remainingDeposit } from "./planetMetal.ts"
import { SurfaceGrid } from "./SurfaceGrid.tsx"
import { usePlanetConstruction, type PlanetConstruction } from "./usePlanetConstruction.ts"

export type PlanetViewProps = {
  construction?: PlanetConstruction
  planet: Planet
  buildings: readonly Building[]
  ownerName: string | undefined
  onBack: () => void
}

export function PlanetView({ planet, buildings, ownerName, onBack, construction }: PlanetViewProps): ReactElement {
  const [pinned, setPinned] = useState<number>()
  const [preview, setPreview] = useState<number>()
  const displayed = pinned ?? preview
  const editor = usePlanetConstruction(planet, buildings, construction, pinned)
  const displayedBuilding = buildings.find((building) => building.area === displayed)
  const order = editor.committed.find((build) => build.area === displayed)

  return (
    <section aria-label="Planet view" className="@container flex min-w-0 flex-1 flex-col overflow-auto bg-background">
      <div className="grid grow gap-px bg-border @3xl:grid-cols-[2fr_5fr_2fr]">
        <PlanetAttributes
          planet={planet}
          ownerName={ownerName}
          capacity={editor.capacity}
          used={construction === undefined ? undefined : editor.committed.length}
        />
        <section
          aria-label="Planet surface"
          className="flex min-h-80 flex-col bg-muted p-3"
          style={{
            background: `radial-gradient(ellipse, color-mix(in srgb, ${PLANET_BIOME_COLORS[planet.biome]} 18%, var(--background)), var(--background))`,
          }}
        >
          <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
            <ArrowLeft />
            Back to star system
          </Button>
          <SurfaceGrid
            count={planet.area}
            buildingsByArea={editor.surface}
            selected={pinned}
            onPreview={setPreview}
            onSelect={(area) => {
              editor.select(null)
              setPreview(undefined)
              setPinned(pinned === area ? undefined : area)
            }}
          />
        </section>
        <section aria-label="Area details" aria-live="polite" className="min-h-24 min-w-0 bg-background p-5">
          {displayed !== undefined && (
            <>
              <h2 className="font-heading text-xl font-semibold">Area {displayed}</h2>
              <AreaContents
                building={displayedBuilding}
                order={order}
                editor={editor}
                controls={pinned === undefined ? undefined : construction}
              />
              {construction?.error !== undefined && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {construction.error}
                </p>
              )}
            </>
          )}
        </section>
      </div>
      <div className="grid min-h-32 basis-1/3 grid-cols-2 divide-x border-t">
        {["Hangar", "Warehouse"].map((title) => (
          <section key={title} className="p-5">
            <h2 className="font-heading text-lg font-semibold">{title}</h2>
          </section>
        ))}
      </div>
    </section>
  )
}

function AreaContents({
  building,
  order,
  editor,
  controls,
}: {
  building: Building | undefined
  order: ReturnType<typeof usePlanetConstruction>["committed"][number] | undefined
  editor: ReturnType<typeof usePlanetConstruction>
  controls: PlanetConstruction | undefined
}): ReactElement {
  if (building !== undefined) {
    return <BuildingDetails building={building} />
  }
  if (order !== undefined) {
    return (
      <div className="mt-4 space-y-3">
        <h3 className="font-heading text-lg font-semibold">{BUILDING_PRESENTATION[order.buildingType].name}</h3>
        <p className="text-sm">Committed cost: {BuildingTraits[order.buildingType].baseCost} credits</p>
        {controls !== undefined && (
          <Button
            variant="outline"
            disabled={!controls.editable || controls.pending}
            onClick={() => {
              controls.cancel(order.id)
            }}
          >
            Cancel construction
          </Button>
        )}
      </div>
    )
  }
  return (
    <>
      <p className="mt-1 text-sm">Empty area</p>
      {controls !== undefined && (
        <ConstructionEditor
          selected={editor.selected}
          onSelect={editor.select}
          onSubmit={editor.submit}
          full={editor.full}
          affordable={editor.affordable}
          disabled={!controls.editable || controls.pending}
        />
      )}
    </>
  )
}

function BuildingDetails({ building }: { building: Building }): ReactElement {
  const presentation = BUILDING_PRESENTATION[building.type]
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <img src={presentation.art} alt="" className="size-16 shrink-0 object-contain" />
        <div className="min-w-0 flex-1 basis-32">
          <h3 className="font-heading text-lg font-semibold">{presentation.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{presentation.description}</p>
        </div>
      </div>
      <BuildingTraitItems traits={BuildingTraits[building.type]} />
    </>
  )
}

function PlanetAttributes({
  planet,
  ownerName,
  capacity,
  used,
}: Pick<PlanetViewProps, "planet" | "ownerName"> & { capacity: number; used: number | undefined }): ReactElement {
  const facts = [
    ["Coordinates", planet.coordinates],
    ["Size", formatCategory(planet.size)],
    ["Biome", formatCategory(planet.biome)],
    ["Metal production", `${metalProduction(planet)} / turn`],
    ["Remaining deposit", remainingDeposit(planet)],
    ["Construction capacity", used === undefined ? capacity : `${used} / ${capacity} used`],
  ]
  return (
    <section aria-label="Planet attributes" className="min-w-0 bg-background p-5 wrap-anywhere">
      <h1 className="font-heading text-2xl font-semibold">{planet.name}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{ownerName === undefined ? "Unclaimed" : `Owned by ${ownerName}`}</p>
      <dl className="mt-5 divide-y border-t">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-2 py-3 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function formatCategory(category: string): string {
  return category.charAt(0) + category.slice(1).toLowerCase()
}
