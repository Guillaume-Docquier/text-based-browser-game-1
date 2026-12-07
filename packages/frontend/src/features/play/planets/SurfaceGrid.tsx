import type { ReactElement } from "react"
import type { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { planetSurface } from "shared/domain/world/planets/planetSurface.ts"
import { BUILDING_APPEARANCE } from "./buildingPresentation.ts"

export type SiteBuilding = { type: BuildingType; status: "Built" | "Draft" | "Planned"; conditional?: boolean }

export function siteDescription(building: SiteBuilding | undefined): string {
  if (building === undefined) {
    return "Empty"
  }
  const name = BUILDING_APPEARANCE[building.type].name
  return building.status === "Built"
    ? name
    : `${building.status} ${name.toLowerCase()}${building.conditional === true ? " if claim succeeds" : ""}`
}

const RADIUS = 40
const ROW = Math.sqrt(3) * RADIUS
const OUTLINE = "0,-38 33,-19 33,19 0,38 -33,19 -33,-19"

export function SurfaceGrid({
  count,
  buildings,
  pinned,
  onInspect,
  onSelect,
}: {
  count: number
  buildings: ReadonlyMap<number, SiteBuilding>
  pinned: number | undefined
  onInspect: (site: number | undefined) => void
  onSelect: (site: number) => void
}): ReactElement {
  const sites = planetSurface(count).map(({ site, q, r }) => ({ site, x: ROW * (q + r / 2), y: 1.5 * RADIUS * r }))
  const halfWidth = Math.max(2 * RADIUS, ...sites.map(({ x }) => Math.abs(x) + RADIUS))
  const halfHeight = Math.max(ROW, ...sites.map(({ y }) => Math.abs(y) + RADIUS))
  return (
    <svg
      role="group"
      aria-label="Surface hexes"
      viewBox={`${-halfWidth} ${-halfHeight} ${2 * halfWidth} ${2 * halfHeight}`}
      className="mx-auto my-auto h-72 min-w-0 w-full @3xl:h-96"
    >
      {sites.map(({ site, x, y }) => {
        const building = buildings.get(site)
        const description = siteDescription(building)
        const name = `Hex ${site + 1}, ${description}`
        const selected = pinned === site
        return (
          <g
            key={site}
            role="button"
            tabIndex={0}
            aria-label={name}
            aria-pressed={selected}
            aria-description={building?.status === "Built" ? `Settled ${description.toLowerCase()}` : description}
            transform={`translate(${x} ${y})`}
            className="group/hex cursor-pointer outline-none"
            onMouseEnter={() => {
              onInspect(site)
            }}
            onMouseLeave={() => {
              onInspect(undefined)
            }}
            onFocus={() => {
              onInspect(site)
            }}
            onBlur={() => {
              onInspect(undefined)
            }}
            onClick={() => {
              onSelect(site)
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                onSelect(site)
              }
            }}
          >
            <title>{name}</title>
            <polygon
              points={OUTLINE}
              fill={selected ? "var(--primary)" : "var(--card)"}
              stroke={selected ? "var(--primary)" : "var(--muted-foreground)"}
              strokeWidth={selected ? 3 : 1.5}
              strokeDasharray={building?.status === "Draft" ? "3 3" : building?.status === "Planned" ? "7 3" : undefined}
              className="group-hover/hex:stroke-foreground group-focus-visible/hex:stroke-ring group-focus-visible/hex:stroke-[4]"
            />
            <g className="pointer-events-none" fill={selected ? "var(--primary-foreground)" : "var(--foreground)"} textAnchor="middle">
              <text y="-21" fontSize="9">
                {site + 1}
              </text>
              {building === undefined ? (
                <text y="9" fontSize="25">
                  +
                </text>
              ) : (
                <>
                  <image
                    href={BUILDING_APPEARANCE[building.type].art}
                    x={building.conditional === true ? -16 : -20}
                    y="-20"
                    width={building.conditional === true ? 32 : 40}
                    height={building.conditional === true ? 32 : 40}
                    opacity={building.status === "Draft" ? 0.65 : 1}
                  />
                  <text y={building.conditional === true ? 21 : 28} fontWeight="600" fontSize="10">
                    {building.status}
                  </text>
                  {building.conditional === true && (
                    <text y="30" fontSize="8">
                      If won
                    </text>
                  )}
                </>
              )}
            </g>
          </g>
        )
      })}
    </svg>
  )
}
