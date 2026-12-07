import type { Galaxy, StarSystem } from "@api-types"
import type { KeyboardEvent, MouseEvent, ReactElement } from "react"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { useMapPanZoom } from "@/features/play/galaxy/useMapPanZoom.ts"
import { MapDepartures } from "./MapDepartures.tsx"
import { LIGHT_YEAR_SIZE, type MapOrders } from "./mapOrders.ts"

const GALAXY_SIZE = 1_000
const GALAXY_PADDING = 25
const GALAXY_MAP_SIZE = GALAXY_SIZE + GALAXY_PADDING * 2
const GALAXY_VIEWPORT_CENTER = { x: GALAXY_SIZE / 2, y: GALAXY_SIZE / 2 }

const REGION_COUNT_PER_AXIS = 10
const REGION_SIZE = GALAXY_SIZE / REGION_COUNT_PER_AXIS
const REGION_ZOOM_PADDING = 2
const REGION_FIT_SCALE = GALAXY_MAP_SIZE / REGION_SIZE - REGION_ZOOM_PADDING
const REGIONS = Array.from({ length: REGION_COUNT_PER_AXIS ** 2 }, (_, index) => ({
  row: Math.floor(index / REGION_COUNT_PER_AXIS),
  column: index % REGION_COUNT_PER_AXIS,
}))
const MINOR_GRID_LINES = Array.from({ length: 99 }, (_, index) => index + 1)
  .filter((index) => index % 10 !== 0)
  .map((index) => index * LIGHT_YEAR_SIZE)
const MAJOR_GRID_LINES = Array.from({ length: REGION_COUNT_PER_AXIS + 1 }, (_, index) => index * REGION_SIZE)

export function GalaxyMap({
  galaxy,
  orders,
  currentPlayerId,
  resetSignal,
  onSelectSystem,
}: {
  orders?: MapOrders
  galaxy: Galaxy
  currentPlayerId: PlayerId
  resetSignal: number
  onSelectSystem: (system: StarSystem) => void
}): ReactElement {
  const systems = galaxy.systems.toSorted((first, second) => Number(second.star.id === SUN_ID) - Number(first.star.id === SUN_ID))
  const panZoom = useMapPanZoom({ resetSignal, viewportCenter: GALAXY_VIEWPORT_CENTER })

  function selectSystem(system: StarSystem): void {
    panZoom.centerOn(
      { x: system.star.x * LIGHT_YEAR_SIZE, y: system.star.y * LIGHT_YEAR_SIZE },
      {
        onCentered: () => {
          onSelectSystem(system)
        },
      },
    )
  }

  function selectAtPointer(event: MouseEvent<SVGGElement>, clicked: StarSystem): void {
    const transform = event.currentTarget.getScreenCTM()
    if (transform === null || event.detail === 0) {
      selectSystem(clicked)
      return
    }
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse())
    let nearest = clicked
    let nearestDistance = 1.5
    for (const system of systems) {
      const distance = Math.hypot(system.star.x * LIGHT_YEAR_SIZE - point.x, system.star.y * LIGHT_YEAR_SIZE - point.y)
      if (distance < nearestDistance) {
        nearest = system
        nearestDistance = distance
      }
    }
    selectSystem(nearest)
  }

  function selectRegion(point: { x: number; y: number }): void {
    panZoom.centerOn(point, { scale: REGION_FIT_SCALE })
  }

  return (
    <svg
      ref={panZoom.viewportRef}
      aria-label="Galaxy map"
      aria-busy={panZoom.isCentering}
      role="group"
      viewBox={`${-GALAXY_PADDING} ${-GALAXY_PADDING} ${GALAXY_MAP_SIZE} ${GALAXY_MAP_SIZE}`}
      className={`size-full touch-none select-none ${panZoom.isPanning ? "cursor-grabbing" : "cursor-grab"} ${
        panZoom.isCentering ? "pointer-events-none" : ""
      }`}
      onPointerCancel={panZoom.onPointerCancel}
      onPointerDown={panZoom.onPointerDown}
      onPointerMove={panZoom.onPointerMove}
      onPointerUp={panZoom.onPointerUp}
    >
      <defs>
        <radialGradient id="galaxy-star-glow">
          <stop offset="0%" stopColor="#fde047" stopOpacity="0.5" />
          <stop offset="45%" stopColor="#facc15" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
        </radialGradient>
        <clipPath id="galaxy-bounds">
          <rect x={-GALAXY_PADDING} y={-GALAXY_PADDING} width={GALAXY_MAP_SIZE} height={GALAXY_MAP_SIZE} />
        </clipPath>
      </defs>
      <g
        transform={panZoom.transform}
        clipPath="url(#galaxy-bounds)"
        className={panZoom.isCentering ? "transition-transform ease-in-out" : undefined}
        style={panZoom.isCentering ? { transitionDuration: `${panZoom.centeringDurationMs}ms` } : undefined}
        onTransitionEnd={panZoom.onTransformTransitionEnd}
      >
        <rect x={-GALAXY_PADDING} y={-GALAXY_PADDING} width={GALAXY_MAP_SIZE} height={GALAXY_MAP_SIZE} fill="#05080f" />
        <GalaxyGrid />
        <GalaxyRegions onSelect={selectRegion} />
        {systems.map((system) => (
          <GalaxyStar
            key={system.star.id}
            system={system}
            zoom={panZoom.scale}
            currentPlayerId={currentPlayerId}
            onSelect={selectSystem}
            onPointerSelect={selectAtPointer}
          />
        ))}
        {orders !== undefined && <MapDepartures orders={orders} zoom={panZoom.scale} />}
      </g>
    </svg>
  )
}

function GalaxyRegions({ onSelect }: { onSelect: (point: { x: number; y: number }) => void }): ReactElement {
  return (
    <g>
      {REGIONS.map(({ row, column }) => (
        <GalaxyRegion key={`${row}-${column}`} row={row} column={column} onSelect={onSelect} />
      ))}
    </g>
  )
}

function GalaxyRegion({
  row,
  column,
  onSelect,
}: {
  row: number
  column: number
  onSelect: (point: { x: number; y: number }) => void
}): ReactElement {
  const x = column * REGION_SIZE
  const y = row * REGION_SIZE

  function selectRegion(): void {
    onSelect({ x: x + REGION_SIZE / 2, y: y + REGION_SIZE / 2 })
  }

  return (
    <rect
      role="button"
      tabIndex={0}
      aria-label={`Center region ${row}${column}`}
      x={x}
      y={y}
      width={REGION_SIZE}
      height={REGION_SIZE}
      fill="transparent"
      stroke="transparent"
      strokeWidth="1"
      vectorEffect="non-scaling-stroke"
      className="cursor-pointer outline-none transition-colors duration-200 hover:fill-sky-200/5 focus:fill-sky-200/5 focus:stroke-sky-200/60"
      onClick={selectRegion}
      onKeyDown={(event) => {
        activateWithKeyboard(event, selectRegion)
      }}
    />
  )
}

function GalaxyGrid(): ReactElement {
  return (
    <g aria-hidden="true">
      {MINOR_GRID_LINES.map((coordinate) => (
        <GalaxyGridLines key={`minor-${coordinate}`} coordinate={coordinate} prominence="minor" />
      ))}
      {MAJOR_GRID_LINES.map((coordinate) => (
        <GalaxyGridLines key={`major-${coordinate}`} coordinate={coordinate} prominence="major" />
      ))}
    </g>
  )
}

function GalaxyGridLines({ coordinate, prominence }: { coordinate: number; prominence: "minor" | "major" }): ReactElement {
  return (
    <g>
      <GalaxyGridLine x1={coordinate} y1={0} x2={coordinate} y2={GALAXY_SIZE} prominence={prominence} />
      <GalaxyGridLine x1={0} y1={coordinate} x2={GALAXY_SIZE} y2={coordinate} prominence={prominence} />
    </g>
  )
}

function GalaxyGridLine({
  x1,
  y1,
  x2,
  y2,
  prominence,
}: {
  x1: number
  y1: number
  x2: number
  y2: number
  prominence: "minor" | "major"
}): ReactElement {
  const isMajor = prominence === "major"

  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={isMajor ? "#a9c2dc" : "#8ba3bd"}
      strokeOpacity={isMajor ? 0.2 : 0.08}
      strokeWidth={isMajor ? 1.5 : undefined}
      vectorEffect="non-scaling-stroke"
    />
  )
}

function GalaxyStar({
  system,
  zoom,
  currentPlayerId,
  onSelect,
  onPointerSelect,
}: {
  system: StarSystem
  zoom: number
  currentPlayerId: PlayerId
  onSelect: (system: StarSystem) => void
  onPointerSelect: (event: MouseEvent<SVGGElement>, system: StarSystem) => void
}): ReactElement {
  const x = system.star.x * LIGHT_YEAR_SIZE
  const y = system.star.y * LIGHT_YEAR_SIZE
  const { hasOwnPlanets, hasOpponentPlanets, rememberedOwner, ownershipLabel } = starOwnership(system, currentPlayerId)
  const isSun = system.star.id === SUN_ID
  const systemName = isSun ? "Sol" : system.star.name
  function selectSystem(): void {
    onSelect(system)
  }

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`View ${systemName} Star System${rememberedOwner ? " (last observed ownership)" : ""}${ownershipLabel}`}
      className="group/star cursor-pointer outline-none"
      onClick={(event) => {
        onPointerSelect(event, system)
      }}
      onKeyDown={(event) => {
        activateWithKeyboard(event, selectSystem)
      }}
    >
      <title>
        {isSun ? `Sol · Sun · ${system.star.coordinates}` : system.star.name}
        {rememberedOwner ? " · Last observed ownership" : ""}
      </title>
      {isSun && (
        <g aria-hidden="true" className="pointer-events-none">
          <circle cx={x} cy={y} r="3" fill="#fb923c" fillOpacity=".22" stroke="#fdba74" strokeWidth=".35" />
          <g transform={`translate(${x + 4} ${y - 2}) scale(${1 / zoom})`} className="pointer-events-auto">
            <rect x="0" y="-24" width="45" height="28" rx="5" fill="#241c17" stroke="#a66837" strokeWidth="1.5" />
            <text x="22.5" y="-3" textAnchor="middle" fontSize="22" fontWeight="600" fill="#ffdfaf">
              Sol
            </text>
          </g>
        </g>
      )}
      <OwnershipMarkers x={x} y={y} owned={hasOwnPlanets} opponent={hasOpponentPlanets} remembered={rememberedOwner} />
      <StarDisc x={x} y={y} isSun={isSun} />
    </g>
  )
}

function activateWithKeyboard(event: KeyboardEvent<SVGGElement>, activate: () => void): void {
  if (event.key !== "Enter" && event.key !== " ") {
    return
  }

  event.preventDefault()
  activate()
}

function starOwnership(
  system: StarSystem,
  currentPlayerId: PlayerId,
): { hasOwnPlanets: boolean; hasOpponentPlanets: boolean; rememberedOwner: boolean; ownershipLabel: string } {
  const hasOwnPlanets = system.planets.some(({ ownerPlayerId }) => ownerPlayerId === currentPlayerId)
  const hasOpponentPlanets = system.planets.some(({ ownerPlayerId }) => ownerPlayerId !== null && ownerPlayerId !== currentPlayerId)
  const rememberedOwner = system.planets.some((planet) => planet.observation === "remembered" && planet.ownerPlayerId !== null)
  const ownershipLabel = hasOwnPlanets
    ? hasOpponentPlanets
      ? " with your and opponents' planets"
      : " with your planets"
    : hasOpponentPlanets
      ? " with opponents' planets"
      : ""

  return { hasOwnPlanets, hasOpponentPlanets, rememberedOwner, ownershipLabel }
}
function OwnershipMarkers({
  x,
  y,
  owned,
  opponent,
  remembered,
}: {
  x: number
  y: number
  owned: boolean
  opponent: boolean
  remembered: boolean
}): ReactElement {
  return (
    <>
      {owned ? (
        <rect
          aria-hidden="true"
          data-ownership-marker="own"
          x={x - 4}
          y={y - 4}
          width="8"
          height="8"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          className="pointer-events-none"
        />
      ) : null}
      {opponent ? (
        <rect
          aria-hidden="true"
          data-ownership-marker="opponent"
          strokeDasharray={remembered ? "2 2" : undefined}
          x={x - 2.5}
          y={y - 2.5}
          width="5"
          height="5"
          fill="none"
          stroke="#64748b"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          className="pointer-events-none"
        />
      ) : null}
    </>
  )
}
function StarDisc({ x, y, isSun }: { x: number; y: number; isSun: boolean }): ReactElement {
  const radius = isSun ? 0.75 : 0.5
  const color = isSun ? "#fb923c" : "#fde047"
  return (
    <>
      <circle
        cx={x}
        cy={y}
        r="1.5"
        fill="url(#galaxy-star-glow)"
        className="pointer-events-none origin-center transition-transform duration-200 ease-out [transform-box:fill-box] group-hover/star:scale-150 group-focus/star:scale-150"
      />
      <circle
        cx={x}
        cy={y}
        r="1.5"
        fill="url(#galaxy-star-glow)"
        opacity="0"
        className="pointer-events-none origin-center transition-[opacity,transform] duration-200 ease-out [transform-box:fill-box] group-hover/star:scale-[1.9] group-hover/star:opacity-80 group-focus/star:scale-[1.9] group-focus/star:opacity-80"
      />
      <circle
        cx={x}
        cy={y}
        r={radius}
        fill={color}
        stroke={color}
        strokeWidth={radius}
        className="pointer-events-none origin-center transition-[fill,transform] duration-200 ease-out [transform-box:fill-box] group-hover/star:scale-150 group-hover/star:fill-yellow-100 group-focus/star:scale-150 group-focus/star:fill-yellow-100"
      />
      <circle
        cx={x}
        cy={y}
        r="1.5"
        fill="transparent"
        stroke="transparent"
        strokeWidth="0.15"
        className="transition-colors duration-200 group-focus/star:stroke-white"
      />
    </>
  )
}
