import type { KnownPlanetView, GameDetailsPlayer, PlanetView, StarView, StarSystemView } from "@api-types"
import type { KeyboardEvent, MouseEvent, ReactElement } from "react"
import { useId, useState } from "react"
import { flushSync } from "react-dom"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { planetImage } from "@/features/play/galaxy/star-system/planetImage.ts"
import { starImage } from "@/features/play/galaxy/star-system/starImage.ts"
import { useMapPanZoom, type ViewBounds } from "@/features/play/galaxy/useMapPanZoom.ts"
import { PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"
import { observationLabel, starName, planetName } from "../../observationLabel.ts"
import { orderStyle } from "../../orders/orderStyle.ts"
import { ClaimFlag } from "../../ships/ClaimFlag.tsx"
import { getShipMarkerSize } from "../../ships/getShipMarkerSize.ts"
import type { OrderActions } from "../../ships/ShipOrders.tsx"
import { planetClaimState, type Claim, type Stations } from "../../ships/stationedShips.ts"
import { MapLayer, MapViewport, type MapCamera } from "../MapViewport.tsx"
import type { ScanSource } from "../scanSources.ts"
import { systemPosition, systemShips, PAN_RADIUS, SYSTEM_CENTER, type MapFocus } from "../shipGeometry.ts"
import { ShipCard, ShipMarkers, ShipRoutes, useShipSelection } from "../ShipLayer.tsx"
import { Starlight } from "../Starlight.tsx"
import { getPlanetOwnerName } from "./getPlanetOwnerName.ts"

const CENTER = SYSTEM_CENTER
const VIEWPORT_CENTER = { x: CENTER, y: CENTER }
const STATION_FOCUS_SCALE = 2
const STAR_RADIUS = 45
const ORBIT_SPACING = 90
const VIEW_PADDING = 60
const PLANET_RADII = {
  [PlanetSize.SMALL]: 25,
  [PlanetSize.MEDIUM]: 30,
  [PlanetSize.LARGE]: 35,
} as const satisfies Record<PlanetSize, number>

type PlanetViewModel = PlanetView & {
  radius: number
  orbitRadius: number
  claim: Claim["state"] | undefined
}

export function StarSystemMap({
  system,
  stations,
  actions,
  players,
  resetSignal,
  focus,
  onSelectGalaxy,
  onSelectBody,
  scans,
  turn,
}: {
  system: StarSystemView
  stations: Stations
  actions?: OrderActions | undefined
  players: readonly GameDetailsPlayer[]
  resetSignal: number
  focus?: MapFocus | undefined
  onSelectGalaxy: () => void
  onSelectBody: (body: BodyRef) => void
  scans: readonly ScanSource[]
  turn: TurnNumber
}): ReactElement {
  const panZoom = useMapPanZoom({
    resetSignal,
    initialFocus: focus === undefined ? undefined : { point: focus.point, scale: STATION_FOCUS_SCALE },
    viewportCenter: VIEWPORT_CENTER,
    panRadius: PAN_RADIUS,
  })
  const [hoveredBody, setHoveredBody] = useState<string>()
  const markerSize = getShipMarkerSize(panZoom)
  const planets = toPlanetViewModels(system, stations)
  const bodies = [
    { x: CENTER, y: CENTER, radius: STAR_RADIUS, ships: stations.stars.get(system.star.id) },
    ...planets.map((planet) => ({ x: planet.x, y: planet.y, radius: planet.radius, ships: stations.planets.get(planet.id) })),
  ]
  const { markers, routes } = systemShips(system, stations, markerSize, bodies)
  const selection = useShipSelection(markers, focus?.shipId)
  const outerOrbitRadius = planets.at(-1)?.orbitRadius ?? 0
  const boundaryRadius = outerOrbitRadius + ORBIT_SPACING * 2
  const viewRadius = boundaryRadius + VIEW_PADDING
  function selectGalaxy(): void {
    panZoom.centerOn(VIEWPORT_CENTER, { onCentered: onSelectGalaxy })
  }

  return (
    <div className="@container relative size-full">
      <MapViewport
        label={`${starName(system.star)} Star System map`}
        viewBox={`${CENTER - viewRadius} ${CENTER - viewRadius} ${viewRadius * 2} ${viewRadius * 2}`}
        panZoom={panZoom}
        background={<SystemBackground planets={planets} star={system.star} scans={scans} camera={panZoom} />}
        onDeselect={() => {
          selection.select(undefined)
        }}
      >
        <ShipRoutes routes={routes} bounds={panZoom.bounds} />
        <SystemBodies
          system={system}
          players={players}
          planets={planets}
          selectGalaxy={selectGalaxy}
          onSelectPlanet={(planet) => {
            onSelectBody(BodyRef.planet({ planetId: planet.id }))
          }}
          hoveredBody={hoveredBody}
          setHoveredBody={setHoveredBody}
        />
        <ShipMarkers markers={markers} size={markerSize} selection={selection} bounds={panZoom.bounds} />
      </MapViewport>
      <ObservationAge planet={planets.find((planet) => planet.id === hoveredBody)} turn={turn} camera={panZoom} />
      <ShipCard
        markers={markers}
        selection={selection}
        actions={actions}
        onSelectBody={(body) => {
          selection.select(undefined)
          onSelectBody(body)
        }}
      />
    </div>
  )
}

function SystemBodies({
  system,
  players,
  planets,
  selectGalaxy,
  onSelectPlanet,
  hoveredBody,
  setHoveredBody,
}: {
  system: StarSystemView
  players: readonly GameDetailsPlayer[]
  planets: PlanetViewModel[]
  selectGalaxy: () => void
  onSelectPlanet: (planet: PlanetView) => void
  hoveredBody: string | undefined
  setHoveredBody: React.Dispatch<React.SetStateAction<string | undefined>>
}): ReactElement {
  const bodies = [
    <Star key="star" star={system.star} onSelect={selectGalaxy} />,
    ...planets.map((planet) => <Planet key={planet.id} planet={planet} players={players} onSelect={onSelectPlanet} />),
  ]
  const bodiesInPaintOrder = bodies.toSorted((first, second) => Number(first.key === hoveredBody) - Number(second.key === hoveredBody))

  return (
    <>
      {bodiesInPaintOrder.map((body) => (
        <g
          key={body.key}
          data-system-body=""
          onPointerEnter={() => {
            flushSync(() => {
              setHoveredBody(String(body.key))
            })
          }}
          onPointerLeave={() => {
            setHoveredBody((current) => (current === body.key ? undefined : current))
          }}
        >
          {body}
        </g>
      ))}
    </>
  )
}

function SystemBackground({
  planets,
  star,
  scans,
  camera,
}: {
  planets: PlanetViewModel[]
  star: StarView
  scans: readonly ScanSource[]
  camera: MapCamera
}): ReactElement {
  return (
    <>
      <MapLayer camera={camera}>
        <Orbits planets={planets} lit={false} />
      </MapLayer>
      <Starlight scans={scans} bounds={camera.isCentering ? centeringBounds(camera.bounds) : camera.bounds} camera={camera} star={star}>
        {star.state === ObservationState.VISIBLE && <StarGlow />}
        <Orbits planets={planets} lit />
      </Starlight>
    </>
  )
}

function centeringBounds(bounds: ViewBounds): ViewBounds {
  return {
    left: bounds.left - PAN_RADIUS,
    top: bounds.top - PAN_RADIUS,
    right: bounds.right + PAN_RADIUS,
    bottom: bounds.bottom + PAN_RADIUS,
  }
}

function ObservationAge({
  planet,
  turn,
  camera,
}: {
  planet: PlanetViewModel | undefined
  turn: TurnNumber
  camera: MapCamera
}): ReactElement | null {
  if (planet?.state !== ObservationState.EXPLORED || camera.isPanning || camera.isCentering) {
    return null
  }
  const scale = camera.pixelsPerUnit * camera.scale
  const x = (planet.x - camera.bounds.left) * scale
  const y = (planet.y - planet.radius - camera.bounds.top) * scale
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md border bg-card/95 px-3 py-2 text-sm font-medium whitespace-nowrap text-card-foreground shadow-lg"
      style={{ left: `clamp(6rem, ${x}px, 100% - 6rem)`, top: `clamp(3rem, ${y - 10}px, 100% - 0.5rem)` }}
    >
      {observationLabel(planet.observedTurn, turn)}
    </div>
  )
}

function StarGlow(): ReactElement {
  const id = useId()
  return (
    <>
      <radialGradient id={id}>
        <stop offset="0.14" stopColor="#ffa93f" stopOpacity="0.72" />
        <stop offset="0.46" stopColor="#ed7b28" stopOpacity="0.18" />
        <stop offset="1" stopColor="#ef7c28" stopOpacity="0" />
      </radialGradient>
      <circle cx={CENTER} cy={CENTER} r={STAR_RADIUS * 5} fill={`url(#${id})`} />
    </>
  )
}

function Orbits({ planets, lit }: { planets: PlanetViewModel[]; lit: boolean }): ReactElement {
  return (
    <g pointerEvents="none" fill="none" stroke={lit ? "#82c6df" : "#28313e"} strokeOpacity={lit ? 0.5 : 1}>
      {planets.map((planet) => (
        <circle
          key={planet.id}
          cx={CENTER}
          cy={CENTER}
          r={planet.orbitRadius}
          strokeWidth={lit ? 1.25 : 1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  )
}

function UnknownBody({ x, y, radius }: { x: number; y: number; radius: number }): ReactElement {
  return (
    <g aria-hidden="true" pointerEvents="none">
      <circle cx={x} cy={y} r={radius} fill="#191f29" />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={radius * 1.15} fontWeight="600" fill="#8c98aa">
        ?
      </text>
    </g>
  )
}

function Star({ star, onSelect }: { star: StarView; onSelect: () => void }): ReactElement {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={star.state === ObservationState.UNKNOWN ? starName(star) : `Return to Galaxy from ${star.name}`}
      className="group/star cursor-pointer outline-none"
      onClick={onSelect}
      onKeyDown={(event) => {
        activateWithKeyboard(event, onSelect)
      }}
    >
      {star.state === ObservationState.UNKNOWN ? (
        <UnknownBody x={CENTER} y={CENTER} radius={STAR_RADIUS} />
      ) : (
        <>
          <image
            href={starImage(star)}
            x={CENTER - STAR_RADIUS}
            y={CENTER - STAR_RADIUS}
            width={STAR_RADIUS * 2}
            height={STAR_RADIUS * 2}
            aria-hidden="true"
            className={star.state === ObservationState.EXPLORED ? "pointer-events-none brightness-50 saturate-50" : "pointer-events-none"}
          />
          <StarLabel x={CENTER} y={CENTER} text={star.name} explored={star.state === ObservationState.EXPLORED} />
        </>
      )}
      <circle
        cx={CENTER}
        cy={CENTER}
        r={STAR_RADIUS + 10}
        fill="transparent"
        stroke="transparent"
        strokeWidth="2"
        className="transition-colors duration-200 group-focus/star:stroke-white"
      />
    </g>
  )
}

function Planet({
  planet,
  players,
  onSelect,
}: {
  planet: PlanetViewModel
  players: readonly GameDetailsPlayer[]
  onSelect: (planet: PlanetView) => void
}): ReactElement {
  const ownerName = getPlanetOwnerName(planet, players)

  function selectPlanet(event: MouseEvent<SVGGElement>): void {
    event.stopPropagation()
    onSelect(planet)
  }

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={
        planet.state === ObservationState.UNKNOWN
          ? planetName(planet)
          : `View ${planet.name} details${ownerName === undefined ? "" : `, owned by ${ownerName}`}`
      }
      aria-description={planet.claim === undefined ? undefined : `${planet.claim} claim`}
      className="group/planet cursor-pointer outline-none"
      onClick={selectPlanet}
      onKeyDown={(event) => {
        activateWithKeyboard(event, () => {
          onSelect(planet)
        })
      }}
    >
      {planet.state === ObservationState.UNKNOWN ? (
        <>
          <title>{planetName(planet)}</title>
          <UnknownBody x={planet.x} y={planet.y} radius={planet.radius} />
        </>
      ) : (
        <>
          {planet.state === ObservationState.VISIBLE && (
            <title>{`${planet.name}, ${planet.size.toLowerCase()} ${planet.biome.toLowerCase()} planet`}</title>
          )}
          <image
            href={planetImage(planet)}
            x={planet.x - planet.radius}
            y={planet.y - planet.radius}
            width={planet.radius * 2}
            height={planet.radius * 2}
            aria-hidden="true"
            data-biome={planet.biome}
            data-size={planet.size}
            className={planet.state === ObservationState.EXPLORED ? "pointer-events-none brightness-50 saturate-50" : "pointer-events-none"}
          />
          {planet.claim !== undefined && <ClaimPreview planet={planet} state={planet.claim} />}
          <PlanetLabel planet={planet} ownerName={ownerName} players={players} />
        </>
      )}
      <circle
        cx={planet.x}
        cy={planet.y}
        r={planet.radius + 10}
        fill="transparent"
        stroke="transparent"
        strokeWidth="2"
        className="transition-colors duration-200 group-focus/planet:stroke-white"
      />
    </g>
  )
}

function ClaimPreview({ planet, state }: { planet: PlanetViewModel; state: Claim["state"] }): ReactElement {
  const { color, dash } = orderStyle[state]
  const halfSize = planet.radius * 1.18
  return (
    <svg
      aria-hidden="true"
      pointerEvents="none"
      x={planet.x - halfSize}
      y={planet.y - halfSize}
      width={halfSize * 2}
      height={halfSize * 2}
      viewBox="-42 -42 84 84"
    >
      <path
        d="M-17 -40H-40V-17 M17 -40H40V-17 M-17 40H-40V17 M17 40H40V17"
        stroke={color}
        strokeDasharray={dash}
        strokeWidth="2.5"
        strokeLinejoin="round"
        fill="none"
      />
      <svg x="-16" y="-19" width="32" height="38">
        <ClaimFlag state={state} />
      </svg>
    </svg>
  )
}

function PlanetLabel({
  planet,
  ownerName,
  players,
}: {
  planet: PlanetViewModel & KnownPlanetView
  ownerName: string | undefined
  players: readonly GameDetailsPlayer[]
}): ReactElement {
  const owner = players.find(({ id }) => id === planet.ownerPlayerId)
  const color = owner === undefined ? "#a4adbd" : PLAYER_COLOR_HEX[owner.color]
  return (
    <text
      x={planet.x}
      y={planet.y + planet.radius + 12}
      textAnchor="middle"
      dominantBaseline="hanging"
      fill={planet.state === ObservationState.EXPLORED ? `color-mix(in srgb, ${color} 60%, #b6becd)` : color}
      fontSize="16"
      fontWeight={ownerName === undefined ? "400" : "600"}
      paintOrder="stroke"
      stroke="#05080f"
      strokeWidth="4"
      strokeLinejoin="round"
    >
      {ownerName ?? "Unclaimed"}
    </text>
  )
}

function activateWithKeyboard(event: KeyboardEvent<SVGGElement>, activate: () => void): void {
  if (event.key !== "Enter" && event.key !== " ") {
    return
  }

  event.preventDefault()
  activate()
}

function StarLabel({ x, y, text, explored }: { x: number; y: number; text: string; explored: boolean }): ReactElement {
  return (
    <text
      x={x}
      y={y + STAR_RADIUS + 24}
      textAnchor="middle"
      dominantBaseline="middle"
      fill={explored ? "#a4adbd" : "#e5edf6"}
      fontSize="14"
      fontWeight="500"
      paintOrder="stroke"
      stroke="#05080f"
      strokeWidth="4"
      strokeLinejoin="round"
    >
      {text}
    </text>
  )
}

function toPlanetViewModels(system: StarSystemView, stations: Stations): PlanetViewModel[] {
  return system.planets
    .map((planet) => {
      const position = systemPosition(system.star, planet)
      return {
        ...planet,
        ...position,
        claim: planetClaimState(stations.planets.get(planet.id) ?? []),
        radius: PLANET_RADII[planet.size],
        orbitRadius: Math.hypot(position.x - CENTER, position.y - CENTER),
      }
    })
    .toSorted((a, b) => a.orbitRadius - b.orbitRadius)
}
