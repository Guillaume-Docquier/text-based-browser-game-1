import type { Player, Planet, StarSystem } from "@api-types"
import type { KeyboardEvent, MouseEvent, ReactElement } from "react"
import { useState } from "react"
import { flushSync } from "react-dom"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { planetImage } from "@/features/play/galaxy/star-system/planetImage.ts"
import { starImage } from "@/features/play/galaxy/star-system/starImage.ts"
import { useMapPanZoom } from "@/features/play/galaxy/useMapPanZoom.ts"
import { PLAYER_COLOR_HEX, UNCLAIMED_COLOR_HEX } from "@/lib/playerColorHex.ts"
import { orderStyle } from "../../orders/orderStyle.ts"
import { ClaimFlag } from "../../ships/ClaimFlag.tsx"
import { getShipMarkerSize } from "../../ships/getShipMarkerSize.ts"
import type { OrderActions } from "../../ships/ShipOrders.tsx"
import { planetClaimState, type Claim, type Stations } from "../../ships/stationedShips.ts"
import { systemPosition, systemShips, PAN_RADIUS, SYSTEM_CENTER, type MapFocus } from "../shipGeometry.ts"
import { ShipCard, ShipMarkers, ShipRoutes, useShipSelection } from "../ShipLayer.tsx"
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

type PlanetViewModel = Planet & {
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
  onSelectPlanet,
}: {
  system: StarSystem
  stations: Stations
  actions?: OrderActions | undefined
  players: readonly Player[]
  resetSignal: number
  focus?: MapFocus | undefined
  onSelectGalaxy: () => void
  onSelectPlanet: (planet: Planet) => void
}): ReactElement {
  const panZoom = useMapPanZoom({
    resetSignal,
    initialFocus: focus === undefined ? undefined : { point: focus.point, scale: STATION_FOCUS_SCALE },
    viewportCenter: VIEWPORT_CENTER,
    panRadius: PAN_RADIUS,
  })
  const markerSize = getShipMarkerSize(panZoom)
  const planets = toPlanetViewModels(system, stations)
  const bodies = [
    { ...system.star, x: CENTER, y: CENTER, radius: STAR_RADIUS, ships: stations.stars.get(system.star.id) },
    ...planets.map((planet) => ({ ...planet, ships: stations.planets.get(planet.id) })),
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
      <svg
        ref={panZoom.viewportRef}
        aria-label={`${system.star.name} Star System map`}
        aria-busy={panZoom.isCentering}
        role="group"
        viewBox={`${CENTER - viewRadius} ${CENTER - viewRadius} ${viewRadius * 2} ${viewRadius * 2}`}
        className={`size-full touch-none bg-[#05080f] select-none ${panZoom.isPanning ? "cursor-grabbing" : "cursor-grab"} ${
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
        <g
          transform={panZoom.transform}
          className={panZoom.isCentering ? "transition-transform ease-in-out" : undefined}
          style={panZoom.isCentering ? { transitionDuration: `${panZoom.centeringDurationMs}ms` } : undefined}
          onTransitionEnd={panZoom.onTransformTransitionEnd}
        >
          {planets.map((planet) => (
            <OccupiedOrbit key={`orbit-${planet.id}`} radius={planet.orbitRadius} />
          ))}
          <ShipRoutes routes={routes} bounds={panZoom.bounds} />
          <SystemBodies system={system} players={players} planets={planets} selectGalaxy={selectGalaxy} onSelectPlanet={onSelectPlanet} />
          <ShipMarkers markers={markers} size={markerSize} selection={selection} bounds={panZoom.bounds} />
        </g>
      </svg>
      <ShipCard markers={markers} selection={selection} actions={actions} />
    </div>
  )
}

function SystemBodies({
  system,
  players,
  planets,
  selectGalaxy,
  onSelectPlanet,
}: {
  system: StarSystem
  players: readonly Player[]
  planets: PlanetViewModel[]
  selectGalaxy: () => void
  onSelectPlanet: (planet: Planet) => void
}): ReactElement {
  const [hoveredBody, setHoveredBody] = useState<string>()
  const bodies = [
    <Star key="star" star={system.star} onSelect={selectGalaxy} />,
    ...planets.map((planet) => (
      <Planet
        key={`planet-${planet.id}`}
        planet={planet}
        players={players}
        ownerName={getPlanetOwnerName(planet, players)}
        onSelect={onSelectPlanet}
      />
    )),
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

function OccupiedOrbit({ radius }: { radius: number }): ReactElement {
  return (
    <circle
      pointerEvents="none"
      cx={CENTER}
      cy={CENTER}
      r={radius}
      fill="none"
      stroke="#67e8f9"
      strokeOpacity="0.18"
      strokeWidth="1.25"
      vectorEffect="non-scaling-stroke"
    />
  )
}

function Star({ star, onSelect }: { star: StarSystem["star"]; onSelect: () => void }): ReactElement {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`Return to Galaxy from ${star.name}`}
      className="group/star cursor-pointer outline-none"
      onClick={onSelect}
      onKeyDown={(event) => {
        activateWithKeyboard(event, onSelect)
      }}
    >
      <image
        href={starImage(star)}
        x={CENTER - STAR_RADIUS}
        y={CENTER - STAR_RADIUS}
        width={STAR_RADIUS * 2}
        height={STAR_RADIUS * 2}
        aria-hidden="true"
        className="pointer-events-none"
      />
      <StarLabel x={CENTER} y={CENTER} text={star.name} />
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
  ownerName,
  onSelect,
}: {
  planet: PlanetViewModel
  players: readonly Player[]
  ownerName: string | undefined
  onSelect: (planet: Planet) => void
}): ReactElement {
  const owner = players.find(({ id }) => id === planet.ownerPlayerId)
  const ownerColor = owner === undefined ? "#e5edf6" : PLAYER_COLOR_HEX[owner.color]

  function selectPlanet(event: MouseEvent<SVGGElement>): void {
    event.stopPropagation()
    onSelect(planet)
  }

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`View ${planet.name} details${ownerName === undefined ? "" : `, owned by ${ownerName}`}`}
      aria-description={planet.claim === undefined ? undefined : `${planet.claim} claim`}
      className="group/planet cursor-pointer outline-none"
      onClick={selectPlanet}
      onKeyDown={(event) => {
        activateWithKeyboard(event, () => {
          onSelect(planet)
        })
      }}
    >
      <title>{`${planet.name}, ${planet.size.toLowerCase()} ${planet.biome.toLowerCase()} planet`}</title>
      <image
        href={planetImage(planet)}
        x={planet.x - planet.radius}
        y={planet.y - planet.radius}
        width={planet.radius * 2}
        height={planet.radius * 2}
        aria-hidden="true"
        data-biome={planet.biome}
        data-size={planet.size}
        className="pointer-events-none"
      />
      {planet.claim !== undefined && <ClaimPreview planet={planet} state={planet.claim} />}
      <PlanetLabel planet={planet} ownerName={ownerName} ownerColor={ownerColor} />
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
  ownerColor,
}: {
  planet: PlanetViewModel
  ownerName: string | undefined
  ownerColor: string
}): ReactElement {
  return (
    <text
      x={planet.x}
      y={planet.y + planet.radius + 12}
      textAnchor="middle"
      dominantBaseline="hanging"
      fill={ownerName === undefined ? UNCLAIMED_COLOR_HEX : ownerColor}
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

function StarLabel({ x, y, text }: { x: number; y: number; text: string }): ReactElement {
  return (
    <text
      x={x}
      y={y + STAR_RADIUS + 24}
      textAnchor="middle"
      dominantBaseline="middle"
      fill="#e5edf6"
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

function toPlanetViewModels(system: StarSystem, stations: Stations): PlanetViewModel[] {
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
