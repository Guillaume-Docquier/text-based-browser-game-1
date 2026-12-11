import type { Building, BuildStructureOrder, Planet } from "@api-types"
import { ArrowLeft } from "lucide-react"
import { type ReactElement, useState } from "react"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { Button } from "@/components/button.tsx"
import { PLANET_BIOME_COLORS } from "@/features/play/galaxy/star-system/planetBiomeColors.ts"
import { BuildingTraitItems } from "./building-traits/BuildingTraitItems.tsx"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"
import { ConstructionEditor, type PlanetConstruction } from "./ConstructionEditor.tsx"
import { planetConstructionPreview, type PlanetConstructionPreview, type SurfaceBuilding } from "./planetConstruction.ts"
import { metalProduction, remainingDeposit } from "./planetMetal.ts"

type PlanetViewProps = {
  planet: Planet
  buildings: readonly Building[]
  ownerName: string | undefined
  onBack: () => void
  construction?: PlanetConstruction
}

export function PlanetView({ planet, buildings, ownerName, onBack, construction }: PlanetViewProps): ReactElement {
  const [pinned, setPinned] = useState<number>()
  const [preview, setPreview] = useState<number>()
  const displayed = pinned ?? preview
  const buildingsByArea = new Map<number, Building>(buildings.map((building) => [building.area, building]))
  const displayedBuilding = displayed === undefined ? undefined : buildingsByArea.get(displayed)

  const constructionPreview = planetConstructionPreview(planet, buildings, construction)

  return (
    <section aria-label="Planet view" className="@container flex min-w-0 flex-1 flex-col overflow-auto bg-background">
      <div className="grid grow gap-px bg-border @3xl:grid-cols-[2fr_5fr_2fr]">
        <PlanetAttributes
          planet={planet}
          ownerName={ownerName}
          capacity={constructionPreview.capacity}
          committed={constructionPreview.committed}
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
            buildingsByArea={constructionPreview.surface}
            selected={pinned}
            onPreview={setPreview}
            onSelect={(area) => {
              construction?.onDraft(undefined)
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
                planet={planet}
                area={displayed}
                isPinned={pinned !== undefined}
                building={displayedBuilding}
                construction={construction}
                preview={constructionPreview}
              />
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
  planet,
  area,
  isPinned,
  building,
  construction,
  preview,
}: {
  planet: Planet
  area: number
  isPinned: boolean
  building: Building | undefined
  construction: PlanetConstruction | undefined
  preview: PlanetConstructionPreview
}): ReactElement {
  if (building !== undefined) {
    return <BuildingDetails building={building} />
  }
  const order = preview.orders.find((order) => order.area === area)
  if (order !== undefined && construction !== undefined) {
    return <CommittedBuildingDetails order={order} construction={construction} />
  }
  if (construction === undefined || !isPinned || planet.ownerPlayerId !== construction.playerId) {
    return <p className="mt-1 text-sm">Empty area</p>
  }
  return (
    <>
      <p className="mt-1 text-sm">Empty area</p>
      <ConstructionEditor
        construction={construction}
        planetId={planet.id}
        area={area}
        remainingCapacity={preview.capacity - preview.committed}
        validation={preview.validation}
      />
    </>
  )
}

function CommittedBuildingDetails({ order, construction }: { order: BuildStructureOrder; construction: PlanetConstruction }): ReactElement {
  return (
    <div className="space-y-4">
      <BuildingDetails building={{ type: order.buildingType }} />
      <p className="mt-4 font-medium text-amber-300">Committed · {BuildingTraits[order.buildingType].baseCost} credits</p>
      <p className="text-sm text-muted-foreground">Construction completes when this turn resolves.</p>
      <Button
        variant="outline"
        className="w-full"
        disabled={!construction.canEdit || construction.pending}
        onClick={() => {
          construction.onCancel(order.id)
        }}
      >
        Cancel build order
      </Button>
      {construction.error !== undefined && <p role="alert">{construction.error}</p>}
    </div>
  )
}

function BuildingDetails({ building }: { building: Pick<Building, "type"> }): ReactElement {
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
  committed,
}: Pick<PlanetViewProps, "planet" | "ownerName"> & { capacity: number; committed: number }): ReactElement {
  const facts = [
    ["Construction capacity", `${Math.max(0, capacity - committed)} / ${capacity} available`],
    ["Coordinates", planet.coordinates],
    ["Size", formatCategory(planet.size)],
    ["Biome", formatCategory(planet.biome)],
    ["Metal production", `${metalProduction(planet)} / turn`],
    ["Remaining deposit", remainingDeposit(planet)],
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

const CENTER = [0, 0] as const
const INNER_RING = [
  [0, -2],
  [1, -1],
  [1, 1],
  [0, 2],
  [-1, 1],
  [-1, -1],
] as const
const OUTER_RING = [
  [0, -4],
  [1, -3],
  [2, -2],
  [2, 0],
  [2, 2],
  [1, 3],
  [0, 4],
  [-1, 3],
  [-2, 2],
  [-2, 0],
  [-2, -2],
  [-1, -3],
] as const
const POSITIONS = [CENTER, ...INNER_RING, ...OUTER_RING]
const HEXAGON = "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)"

function SurfaceGrid({
  count,
  buildingsByArea,
  selected,
  onPreview,
  onSelect,
}: {
  count: number
  buildingsByArea: ReadonlyMap<number, SurfaceBuilding>
  selected: number | undefined
  onPreview: (area: number | undefined) => void
  onSelect: (area: number) => void
}): ReactElement {
  return (
    <div className="grid flex-1 place-items-center [container-type:size]">
      <div className="relative aspect-square w-[min(100cqw,100cqh)]">
        {POSITIONS.slice(0, count).map(([column, halfRow], index) => {
          const area = index + 1
          const building = buildingsByArea.get(area)
          const presentation = building === undefined ? undefined : BUILDING_PRESENTATION[building.type]
          return (
            <button
              key={area}
              type="button"
              aria-label={`Area ${area}`}
              aria-description={
                presentation === undefined
                  ? "Empty area"
                  : `${presentation.name}${building?.state === undefined ? "" : ` · ${building.state}`}`
              }
              aria-pressed={selected === area}
              onMouseEnter={() => {
                onPreview(area)
              }}
              onMouseLeave={() => {
                onPreview(undefined)
              }}
              onClick={() => {
                onSelect(area)
              }}
              className="group absolute h-[19%] aspect-[1.1547] -translate-x-1/2 -translate-y-1/2 cursor-pointer bg-muted-foreground/60 hover:bg-foreground aria-pressed:bg-primary focus-visible:bg-ring"
              style={{ clipPath: HEXAGON, left: `${50 + column * 10 * Math.sqrt(3)}%`, top: `${50 + halfRow * 10}%` }}
            >
              <span
                style={{ clipPath: HEXAGON }}
                className={`absolute inset-px group-focus-visible:inset-1 group-aria-pressed:inset-0.5 ${building?.state === "Draft" ? "bg-teal-950" : building?.state === "Committed" ? "bg-amber-950" : "bg-card group-aria-pressed:bg-primary"}`}
              />
              <span className="absolute inset-px grid place-items-center text-2xl font-light text-muted-foreground group-hover:text-foreground group-aria-pressed:text-primary-foreground">
                {presentation !== undefined ? (
                  <img
                    src={presentation.art}
                    alt=""
                    className={`aspect-square w-[63%] object-contain ${building?.state === "Draft" ? "opacity-50" : ""}`}
                  />
                ) : (
                  "+"
                )}
              </span>
              {building?.state !== undefined && (
                <span className="absolute inset-x-0 bottom-[12%] text-[clamp(0.5rem,1.3cqw,0.75rem)] font-semibold text-foreground">
                  {building.state}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
