import type { Building, Planet } from "@api-types"
import { ArrowLeft } from "lucide-react"
import { type ReactElement, useState } from "react"
import type { BuildStructureOrderDetails, ConstructionOrder } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { constructionCapacity } from "shared/game-rules/buildings/buildOrderRules.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { PLANET_BIOME_COLORS } from "@/features/play/galaxy/star-system/planetBiomeColors.ts"
import { BuildingTraitItems } from "./building-traits/BuildingTraitItems.tsx"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"
import { CommittedConstruction, ConstructionEditor } from "./ConstructionEditor.tsx"
import { metalProduction, remainingDeposit } from "./planetMetal.ts"
import { PlanetSurfaceGrid, type SurfaceBuilding } from "./PlanetSurfaceGrid.tsx"

type PlanetViewProps = {
  planet: Planet
  buildings: readonly Building[]
  ownerName: string | undefined
  onBack: () => void
  construction?: {
    orders: readonly ConstructionOrder[]
    choice: BuildStructureOrderDetails | undefined
    draft: BuildStructureOrderDetails | undefined
    canEdit: boolean
    isPending: boolean
    error: string | undefined
    onChoose: (details: BuildStructureOrderDetails | undefined) => void
    onSubmit: (details: BuildStructureOrderDetails) => void
    onCancel: (id: OrderId) => void
  }
}

export function PlanetView({ planet, buildings, ownerName, onBack, construction }: PlanetViewProps): ReactElement {
  const [pinned, setPinned] = useState<number>()
  const [preview, setPreview] = useState<number>()
  const displayed = pinned ?? preview
  const totalCapacity = constructionCapacity(buildings)
  const usedCapacity = construction?.orders.length
  const surfaceBuildings = getSurfaceBuildings(buildings, construction)

  return (
    <section aria-label="Planet view" className="@container flex min-w-0 flex-1 flex-col overflow-auto bg-background">
      <div className="grid grow gap-px bg-border @3xl:grid-cols-[2fr_5fr_2fr]">
        <PlanetAttributes planet={planet} ownerName={ownerName} totalCapacity={totalCapacity} usedCapacity={usedCapacity} />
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
          <PlanetSurfaceGrid
            count={planet.area}
            buildingsByArea={surfaceBuildings}
            selected={pinned}
            onPreview={setPreview}
            onSelect={(area) => {
              construction?.onChoose(undefined)
              setPreview(undefined)
              setPinned(pinned === area ? undefined : area)
            }}
          />
        </section>
        <section aria-label="Area details" aria-live="polite" className="min-h-24 min-w-0 bg-background p-5">
          {displayed !== undefined && (
            <>
              <h2 className="font-heading text-xl font-semibold">Area {displayed}</h2>
              <AreaDetails
                area={displayed}
                pinned={pinned === displayed}
                planet={planet}
                building={buildings.find(({ area }) => area === displayed)}
                construction={construction}
                totalCapacity={totalCapacity}
              />
            </>
          )}
          {construction?.error !== undefined && pinned !== undefined && (
            <Alert variant="destructive" className="mt-3">
              <AlertDescription>{construction.error}</AlertDescription>
            </Alert>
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

function getSurfaceBuildings(
  buildings: readonly Building[],
  construction: PlanetViewProps["construction"],
): ReadonlyMap<number, SurfaceBuilding> {
  const surface = new Map<number, SurfaceBuilding>(buildings.map(({ area, type }) => [area, { type, state: "built" }]))
  for (const { area, buildingType } of construction?.orders ?? []) {
    surface.set(area, { type: buildingType, state: "committed" })
  }
  if (construction?.draft !== undefined) {
    const { area, buildingType } = construction.draft
    surface.set(area, { type: buildingType, state: "draft" })
  }
  return surface
}

function AreaDetails({
  area,
  pinned,
  planet,
  building,
  construction,
  totalCapacity,
}: {
  area: number
  pinned: boolean
  planet: Planet
  building: Building | undefined
  construction: PlanetViewProps["construction"]
  totalCapacity: number
}): ReactElement {
  if (building !== undefined) {
    return <BuildingDetails building={building} />
  }

  const order = construction?.orders.find((order) => order.area === area)
  if (construction === undefined || (!pinned && order === undefined)) {
    return <p className="mt-1 text-sm">Empty area</p>
  }

  const disabled = !construction.canEdit || construction.isPending
  return (
    <>
      {order === undefined ? (
        <AreaConstructionEditor
          area={area}
          planetId={planet.id}
          construction={construction}
          disabled={disabled}
          totalCapacity={totalCapacity}
        />
      ) : (
        <CommittedConstruction
          order={order}
          canCancel={pinned && !disabled}
          onCancel={() => {
            construction.onCancel(order.id)
          }}
        />
      )}
    </>
  )
}

function AreaConstructionEditor({
  area,
  planetId,
  construction,
  disabled,
  totalCapacity,
}: {
  area: number
  planetId: Planet["id"]
  construction: NonNullable<PlanetViewProps["construction"]>
  disabled: boolean
  totalCapacity: number
}): ReactElement {
  const { choice, draft, orders, onChoose, onSubmit } = construction
  return (
    <>
      {choice === undefined && <p className="mt-1 text-sm">Empty area</p>}
      <ConstructionEditor
        value={choice?.buildingType ?? null}
        isDraftValid={draft !== undefined}
        capacityFull={orders.length >= totalCapacity}
        disabled={disabled}
        onSelect={(buildingType) => {
          onChoose(
            buildingType === null
              ? undefined
              : {
                  type: OrderType.BUILD_STRUCTURE,
                  planetId,
                  area: AreaNumber.create(area),
                  buildingType,
                },
          )
        }}
        onSubmit={() => {
          if (draft !== undefined) {
            onSubmit(draft)
          }
        }}
      />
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
  totalCapacity,
  usedCapacity,
}: Pick<PlanetViewProps, "planet" | "ownerName"> & { totalCapacity: number; usedCapacity: number | undefined }): ReactElement {
  const facts = [
    ["Coordinates", planet.coordinates],
    ["Size", formatCategory(planet.size)],
    ["Biome", formatCategory(planet.biome)],
    ["Metal production", `${metalProduction(planet)} / turn`],
    ["Remaining deposit", remainingDeposit(planet)],
    ["Construction capacity", usedCapacity === undefined ? totalCapacity : `${usedCapacity} / ${totalCapacity} used`],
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
