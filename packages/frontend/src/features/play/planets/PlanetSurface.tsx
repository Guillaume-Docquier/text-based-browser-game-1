import type { Planet, PlayerView, PrivatePlanningState } from "@api-types"
import { type ReactElement, useState } from "react"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import type { BuildingId } from "shared/domain/world/buildings/Building.ts"
import { BUILDING_DEFINITIONS, grantsAction } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { constructionProblem, hasOwnedCommandCenter } from "shared/domain/world/buildings/ConstructionOrder.ts"
import { planetSurface } from "shared/domain/world/planets/planetSurface.ts"
import { OutputOwnershipSchema, type OutputOwnership } from "shared/domain/world/warehouse.ts"
import commandCenterArt from "@/assets/buildings/command-center.png"
import mineArt from "@/assets/buildings/mine.png"
import refineryArt from "@/assets/buildings/refinery.png"
import shipyardArt from "@/assets/buildings/shipyard.png"
import tradeCenterArt from "@/assets/buildings/trade-center.png"
import { observationLabel } from "../observationLabel.ts"
import { CONSTRUCTION_NAMES, ConstructionPanel, type ConstructionPlanning } from "./ConstructionPanel.tsx"
import { RefineryPanel, type RefineryPlanning } from "./RefineryPanel.tsx"
import { ShipyardPanel, type ShipbuildingPlanning } from "./ShipyardPanel.tsx"

const BUILDING_APPEARANCE = {
  [BuildingType.REFINERY]: { name: CONSTRUCTION_NAMES.REFINERY, art: refineryArt },
  [BuildingType.MINE]: { name: CONSTRUCTION_NAMES.MINE, art: mineArt },
  [BuildingType.SHIPYARD]: { name: CONSTRUCTION_NAMES.SHIPYARD, art: shipyardArt },
  [BuildingType.COMMAND_CENTER]: { name: "Command center", art: commandCenterArt },
  [BuildingType.TRADE_CENTER]: { name: CONSTRUCTION_NAMES.TRADE_CENTER, art: tradeCenterArt },
} satisfies Record<BuildingType, { name: string; art: string }>

const RADIUS = 40
const HEX_WIDTH = Math.sqrt(3) * RADIUS
const HEX_OUTLINE = "0,-38 33,-19 33,19 0,38 -33,19 -33,-19"

export function PlanetSurface({
  planet,
  artwork,
  buildings,
  shipbuilding,
  planning,
  mining,
  refining,
}: {
  planet: Exclude<Planet, { observation: "unknown" }>
  artwork: string
  buildings: PlayerView["buildings"]
  refining?: RefineryPlanning
  mining?: {
    outputs: PrivatePlanningState["settings"]["mineOutputs"]
    open: boolean
    pending: boolean
    error: string | undefined
    set: (mineId: BuildingId, output: OutputOwnership) => void
  }
  shipbuilding?: ShipbuildingPlanning
  planning?: ConstructionPlanning | undefined
}): ReactElement {
  const [selectedSite, setSelectedSite] = useState(0)
  const occupied = new Map(buildings.filter((building) => building.planetId === planet.id).map((building) => [building.site, building]))
  const sites = planetSurface(planet.area).map(({ site, q, r }) => ({
    site,
    x: HEX_WIDTH * (q + r / 2),
    y: RADIUS * 1.5 * r,
  }))
  const halfWidth = Math.max(HEX_WIDTH * 1.5, ...sites.map(({ x }) => Math.abs(x) + HEX_WIDTH / 2 + 5))
  const halfHeight = Math.max(RADIUS * 2, ...sites.map(({ y }) => Math.abs(y) + RADIUS + 5))
  const selectedBuilding = occupied.get(selectedSite)
  const selectedType = selectedBuilding?.type
  const definition = selectedType === undefined ? undefined : BUILDING_DEFINITIONS[selectedType]
  const refiningAction = definition?.actions.find((action) => action.type === "refining")
  const order = planning?.orders.find((candidate) => candidate.planetId === planet.id)

  return (
    <section aria-label="Planet surface" className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/70 bg-[#080e18]">
      <header className="flex items-center gap-3 border-b border-border/60 px-4 py-2">
        <img alt={planet.name} src={artwork} className="size-10 object-contain" />
        <h2 className="font-heading text-lg font-semibold">Planet surface</h2>
        {planet.observation === "remembered" && <p className="text-sm text-muted-foreground">{observationLabel(planet)}</p>}
      </header>
      <svg
        role="group"
        aria-label="Surface hexes"
        viewBox={`${-halfWidth} ${-halfHeight} ${2 * halfWidth} ${2 * halfHeight}`}
        className="my-auto h-56 w-full sm:h-72"
      >
        {sites.map(({ site, x, y }) => {
          const type = occupied.get(site)?.type
          const planned = order?.site === site
          const displayType = planned ? order.type : type
          const appearance = displayType === undefined ? undefined : BUILDING_APPEARANCE[displayType]
          const isSelected = site === selectedSite
          return (
            <g
              key={site}
              transform={`translate(${x} ${y})`}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${siteName(site)}, ${planned ? `Planned ${BUILDING_APPEARANCE[order.type].name.toLowerCase()}` : (appearance?.name ?? "Empty")}`}
              className="group/hex cursor-pointer outline-none"
              onClick={() => {
                setSelectedSite(site)
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  setSelectedSite(site)
                }
              }}
            >
              <polygon
                points={HEX_OUTLINE}
                fill={appearance === undefined ? "#142333" : "#27384a"}
                stroke={isSelected ? "#7dd3fc" : "#50647a"}
                strokeWidth={isSelected ? 3 : 1.5}
                strokeDasharray={planned ? "5 3" : undefined}
                className="group-hover/hex:stroke-sky-200 group-focus-visible/hex:stroke-white group-focus-visible/hex:stroke-[4]"
              />
              {appearance === undefined ? (
                <text textAnchor="middle" dominantBaseline="central" fill="#a2b4c6" fontSize="15" className="pointer-events-none">
                  {site + 1}
                </text>
              ) : (
                <image
                  href={appearance.art}
                  opacity={planned ? 0.5 : 1}
                  x="-25"
                  y="-26"
                  width="50"
                  height="50"
                  aria-label={appearance.name}
                  className="pointer-events-none"
                />
              )}
            </g>
          )
        })}
      </svg>
      <p role="status" aria-label="Selected site" className="border-t border-border/60 px-4 py-3 text-sm">
        <span className="font-semibold">{siteName(selectedSite)}</span>
        <span className="px-2 text-muted-foreground" aria-hidden="true">
          ·
        </span>
        {order?.site === selectedSite
          ? `Planned ${BUILDING_APPEARANCE[order.type].name.toLowerCase()}`
          : selectedType === undefined
            ? "Empty"
            : BUILDING_APPEARANCE[selectedType].name}
        {definition !== undefined && definition.income > 0 && (
          <span className="ml-3 text-muted-foreground">{definition.income} credits per turn</span>
        )}
      </p>
      {selectedBuilding !== undefined && refiningAction !== undefined && refining !== undefined && (
        <RefineryPanel
          key={`${selectedBuilding.id}-${planning?.turn}-${refining.orders.find((o) => o.buildingId === selectedBuilding.id)?.id ?? "draft"}`}
          plan={refining}
          recipe={refiningAction.recipe}
          id={selectedBuilding.id}
          site={selectedSite}
        />
      )}
      {selectedBuilding !== undefined && definition?.extractsMetal === true && (
        <section aria-label="Mine" className="space-y-2 border-t border-border/60 px-4 py-3">
          <h3 className="font-heading font-semibold">Mine · {siteName(selectedSite)}</h3>
          <p>
            Capacity {planet.metalProduction} metal per turn ·{" "}
            {planet.remainingMetalDeposit === 0 ? "Deposit exhausted" : `${planet.remainingMetalDeposit} remaining in deposit`}
          </p>
          {mining !== undefined && (
            <label className="flex flex-wrap items-center gap-3 text-sm">
              Mine output
              <select
                className="rounded border border-border bg-background px-2 py-1.5"
                disabled={!mining.open || mining.pending}
                value={mining.outputs.find((o) => o.mineId === selectedBuilding.id)?.output ?? "owner"}
                onChange={(event) => {
                  mining.set(selectedBuilding.id, OutputOwnershipSchema.parse(event.target.value))
                }}
              >
                <option value="owner">Owned</option>
                <option value="public">Public</option>
              </select>
            </label>
          )}
          {mining?.error !== undefined && <p role="alert">{mining.error}</p>}
        </section>
      )}
      {selectedBuilding !== undefined && grantsAction(selectedBuilding, "shipbuilding") && shipbuilding !== undefined && (
        <ShipyardPanel
          key={`${selectedBuilding.id}-${planning?.turn}-${shipbuilding.orders.find((candidate) => candidate.yardId === selectedBuilding.id)?.id ?? "draft"}`}
          yard={selectedBuilding}
          planet={planet}
          plan={shipbuilding}
        />
      )}
      {planning !== undefined &&
        selectedType !== BuildingType.SHIPYARD &&
        selectedType !== BuildingType.REFINERY &&
        selectedType !== BuildingType.MINE &&
        hasOwnedCommandCenter(planet, planning.playerId, buildings) && (
          <ConstructionPanel
            key={`${planning.turn}-${order?.id ?? "draft"}`}
            plan={planning}
            site={selectedSite}
            problemFor={(type) =>
              constructionProblem({
                type,
                planet,
                playerId: planning.playerId,
                buildings,
                orders: planning.orders,
                available: planning.available,
                site: selectedSite,
              })
            }
            order={order}
          />
        )}
    </section>
  )
}

function siteName(site: number): string {
  return site === 0 ? "Center hex" : `Hex ${site + 1}`
}
