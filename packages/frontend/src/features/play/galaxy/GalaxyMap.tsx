import type { Galaxy, StarSystem } from "@api-types"
import type { KeyboardEvent, ReactElement } from "react"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { starStyle } from "@/features/play/galaxy/starStyle.ts"
import { useMapPanZoom } from "@/features/play/galaxy/useMapPanZoom.ts"
import { getShipMarkerSize } from "../ships/getShipMarkerSize.ts"
import { ShipMarker } from "../ships/ShipMarker.tsx"
import type { OrderActions } from "../ships/ShipOrders.tsx"
import type { Stations } from "../ships/stationedShips.ts"
import { galaxyShips, GALAXY_UNITS_PER_LY, type MapFocus } from "./shipGeometry.ts"
import { ShipCard, ShipMarkers, ShipRoutes, useShipSelection } from "./ShipLayer.tsx"

const GALAXY_SIZE = 1_000
const GALAXY_PADDING = 25
const GALAXY_MAP_SIZE = GALAXY_SIZE + GALAXY_PADDING * 2
const GALAXY_VIEWPORT_CENTER = { x: GALAXY_SIZE / 2, y: GALAXY_SIZE / 2 }
const LIGHT_YEAR_SIZE = GALAXY_UNITS_PER_LY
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
  stations,
  actions,
  currentPlayerId,
  resetSignal,
  focus,
  onSelectSystem,
}: {
  galaxy: Galaxy
  stations: Stations
  actions?: OrderActions | undefined
  currentPlayerId: PlayerId
  resetSignal: number
  focus?: MapFocus | undefined
  onSelectSystem: (system: StarSystem) => void
}): ReactElement {
  const panZoom = useMapPanZoom({
    resetSignal,
    initialFocus: focus === undefined ? undefined : { point: focus.point, scale: REGION_FIT_SCALE },
    viewportCenter: GALAXY_VIEWPORT_CENTER,
  })
  const markerSize = getShipMarkerSize(panZoom)

  const { markers, routes } = galaxyShips(stations, markerSize)
  const selection = useShipSelection(markers, focus?.shipId)
  function selectSystem(system: StarSystem): void {
    selection.select(undefined)
    panZoom.centerOn(
      { x: system.star.x * LIGHT_YEAR_SIZE, y: system.star.y * LIGHT_YEAR_SIZE },
      {
        onCentered: () => {
          onSelectSystem(system)
        },
      },
    )
  }

  function selectRegion(point: { x: number; y: number }): void {
    if (selection.selected !== undefined) {
      selection.select(undefined)
      return
    }
    panZoom.centerOn(point, { scale: REGION_FIT_SCALE })
  }

  return (
    <div className="relative size-full">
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
        onPointerUp={(event) => {
          if (!panZoom.isPanning && event.target === event.currentTarget && event.button === 0) {
            selection.select(undefined)
          }
          panZoom.onPointerUp(event)
        }}
      >
        <defs>
          <radialGradient id="galaxy-sol-glow">
            <stop offset="25%" stopColor="#fb923c" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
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
          className={panZoom.isCentering ? "transition-transform ease-in-out" : undefined}
          style={panZoom.isCentering ? { transitionDuration: `${panZoom.centeringDurationMs}ms` } : undefined}
          onTransitionEnd={panZoom.onTransformTransitionEnd}
        >
          <g clipPath="url(#galaxy-bounds)">
            <rect x={-GALAXY_PADDING} y={-GALAXY_PADDING} width={GALAXY_MAP_SIZE} height={GALAXY_MAP_SIZE} fill="#05080f" />
            <GalaxyGrid />
            <ShipRoutes routes={routes} bounds={panZoom.bounds} />
            <GalaxyRegions onSelect={selectRegion} />
            {galaxy.systems.map((system) => (
              <GalaxyStar key={system.star.id} system={system} currentPlayerId={currentPlayerId} onSelect={selectSystem} />
            ))}
          </g>
          {galaxy.systems.map((system) => (
            <SystemShipCounts key={system.star.id} system={system} stations={stations} size={markerSize} />
          ))}
          <ShipMarkers markers={markers} size={markerSize} selection={selection} bounds={panZoom.bounds} />
        </g>
      </svg>
      <ShipCard galaxy markers={markers} selection={selection} actions={actions} />
    </div>
  )
}

function SystemShipCounts({ system, stations, size }: { system: StarSystem; stations: Stations; size: number }): ReactElement | null {
  const { star, planets } = system
  const ships = [...(stations.stars.get(star.id) ?? []), ...planets.flatMap(({ id }) => stations.planets.get(id) ?? [])].filter(
    (entry) => entry.departure?.state !== "committed",
  )
  if (ships.length === 0) {
    return null
  }

  const mine = ships.filter(({ own }) => own)
  const others = ships.length - mine.length
  const offset = mine.length > 0 && others > 0 ? size / 2 : 0
  const x = star.x * LIGHT_YEAR_SIZE - size / 2
  const y = star.y * LIGHT_YEAR_SIZE - 4 - size * 1.1
  return (
    <g pointerEvents="none" role="img" aria-label={`${star.name} ships: ${mine.length} yours, ${others} others`}>
      {mine.length > 0 && (
        <g transform={`translate(${x - offset} ${y})`}>
          <ShipMarker size={size} own color={mine[0].color} count={mine.length} />
        </g>
      )}
      {others > 0 && (
        <g transform={`translate(${x + offset} ${y})`}>
          <ShipMarker size={size} own={false} color="#e5edf6" count={others} />
        </g>
      )}
    </g>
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
  currentPlayerId,
  onSelect,
}: {
  system: StarSystem
  currentPlayerId: PlayerId
  onSelect: (system: StarSystem) => void
}): ReactElement {
  const { radius, color, haloRadius, halo } = starStyle(system.star)
  const x = system.star.x * LIGHT_YEAR_SIZE
  const y = system.star.y * LIGHT_YEAR_SIZE
  const hasOwnPlanets = system.planets.some(({ ownerPlayerId }) => ownerPlayerId === currentPlayerId)
  const hasOpponentPlanets = system.planets.some(({ ownerPlayerId }) => ownerPlayerId !== null && ownerPlayerId !== currentPlayerId)
  const ownershipLabel = hasOwnPlanets
    ? hasOpponentPlanets
      ? " with your and opponents' planets"
      : " with your planets"
    : hasOpponentPlanets
      ? " with opponents' planets"
      : ""

  function selectSystem(): void {
    onSelect(system)
  }

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`View ${system.star.name} Star System${ownershipLabel}`}
      className="group/star cursor-pointer outline-none"
      onClick={selectSystem}
      onKeyDown={(event) => {
        activateWithKeyboard(event, selectSystem)
      }}
    >
      <title>{system.star.name}</title>
      {hasOwnPlanets ? (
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
      {hasOpponentPlanets ? (
        <rect
          aria-hidden="true"
          data-ownership-marker="opponent"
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
      <circle
        cx={x}
        cy={y}
        r={haloRadius}
        fill={halo}
        className="pointer-events-none origin-center transition-transform duration-200 ease-out [transform-box:fill-box] group-hover/star:scale-150 group-focus/star:scale-150"
      />
      <circle
        cx={x}
        cy={y}
        r="1.5"
        fill={halo}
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
