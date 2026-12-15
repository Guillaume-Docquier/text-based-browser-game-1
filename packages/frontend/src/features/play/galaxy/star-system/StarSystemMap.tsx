import type { Player, Planet, StarSystem } from "@api-types"
import { Distance, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import type { KeyboardEvent, MouseEvent, ReactElement } from "react"
import { useState } from "react"
import { flushSync } from "react-dom"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { planetImage } from "@/features/play/galaxy/star-system/planetImage.ts"
import { starImage } from "@/features/play/galaxy/star-system/starImage.ts"
import { useMapPanZoom } from "@/features/play/galaxy/useMapPanZoom.ts"
import { PLAYER_COLOR_HEX, UNCLAIMED_COLOR_HEX } from "@/lib/playerColorHex.ts"
import { getShipMarkerSize } from "../../ships/getShipMarkerSize.ts"
import { ShipDetails } from "../../ships/ShipDetails.tsx"
import { ShipMarker } from "../../ships/ShipMarker.tsx"
import type { StationedShip, Stations } from "../../ships/stationedShips.ts"
import { getPlanetOwnerName } from "./getPlanetOwnerName.ts"

const CENTER = 500
const VIEWPORT_CENTER = { x: CENTER, y: CENTER }
const STAR_RADIUS = 45
const INNER_ORBIT_RADIUS = 90
const ORBIT_SPACING = 70
const ORBIT_SPACING_AU = 5
const VIEW_PADDING = 60
const PLANET_RADII = {
  [PlanetSize.SMALL]: 25,
  [PlanetSize.MEDIUM]: 30,
  [PlanetSize.LARGE]: 35,
} as const satisfies Record<PlanetSize, number>

type PlanetViewModel = Planet & {
  radius: number
  orbitRadius: number
}

export function StarSystemMap({
  system,
  stations,
  players,
  resetSignal,
  onSelectGalaxy,
  onSelectPlanet,
}: {
  system: StarSystem
  stations: Stations
  players: readonly Player[]
  resetSignal: number
  onSelectGalaxy: () => void
  onSelectPlanet: (planet: Planet) => void
}): ReactElement {
  const panZoom = useMapPanZoom({ resetSignal, viewportCenter: VIEWPORT_CENTER })
  const markerSize = getShipMarkerSize(panZoom)
  const [selected, setSelected] = useState<ShipId>()
  const [preview, setPreview] = useState<ShipId>()
  const planets = toPlanetViewModels(system)
  const markers = systemMarkers(system, planets, stations, markerSize)
  const displayed = markers.find(({ entry }) => entry.ship.id === (preview ?? selected))

  function selectShip(id: ShipId | undefined): void {
    setPreview(undefined)
    setSelected(id === selected ? undefined : id)
  }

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
            selectShip(undefined)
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
          <SystemBodies system={system} players={players} planets={planets} selectGalaxy={selectGalaxy} onSelectPlanet={onSelectPlanet} />
          {markers.map(({ entry, location, x, y }) => (
            <SystemShip
              key={entry.ship.id}
              entry={entry}
              location={location}
              x={x}
              y={y}
              size={markerSize}
              selected={entry.ship.id === selected}
              highlighted={entry.ship.id === preview}
              onSelect={selectShip}
              onPreview={setPreview}
            />
          ))}
        </g>
      </svg>
      {displayed !== undefined && (
        <section
          aria-label="Ship details"
          aria-live="polite"
          className="pointer-events-none absolute right-4 bottom-4 w-72 @4xl:top-16 @4xl:bottom-auto @4xl:w-80 max-w-[calc(100%-2rem)] rounded-lg border bg-card px-5 pt-4 pb-2 text-card-foreground shadow-xl"
        >
          <ShipDetails entry={displayed.entry} location={displayed.location} />
        </section>
      )}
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

type SystemMarker = { entry: StationedShip; location: string; x: number; y: number }

function systemMarkers(system: StarSystem, planets: PlanetViewModel[], stations: Stations, size: number): SystemMarker[] {
  const bodies = [
    { ...system.star, x: CENTER, y: CENTER, radius: STAR_RADIUS, ships: stations.stars.get(system.star.id) },
    ...planets.map((planet) => ({ ...planet, ships: stations.planets.get(planet.id) })),
  ]
  return bodies.flatMap((body) => {
    const ships = body.ships ?? []
    const coordinates = body.coordinates
      .split(":")
      .map((part) => part.padStart(2, "0"))
      .join(":")
    return ships.map((entry, index) => ({
      entry,
      location: `${body.name} (${coordinates})`,
      x: body.x + (index - ships.length / 2) * size,
      y: body.y - body.radius - size * 1.1,
    }))
  })
}

function SystemShip({
  entry,
  location,
  x,
  y,
  size,
  selected,
  highlighted,
  onSelect,
  onPreview,
}: SystemMarker & {
  size: number
  selected: boolean
  highlighted: boolean
  onSelect: (id: ShipId) => void
  onPreview: (id: ShipId | undefined) => void
}): ReactElement {
  const { ship, name, ownerName, own, color } = entry
  return (
    <g
      transform={`translate(${x} ${y})`}
      role="button"
      tabIndex={0}
      className="group/ship cursor-pointer outline-none"
      aria-label={`${name}, ${ownerName}, ${location}`}
      aria-pressed={selected}
      onPointerEnter={() => {
        onPreview(ship.id)
      }}
      onPointerLeave={() => {
        onPreview(undefined)
      }}
      onClick={() => {
        onSelect(ship.id)
      }}
      onKeyDown={(event) => {
        activateWithKeyboard(event, () => {
          onSelect(ship.id)
        })
      }}
    >
      <rect width={size} height={size} fill="transparent" />
      <ShipMarker size={size} color={color} own={own} type={ship.type} selected={selected} highlighted={highlighted} />
    </g>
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

function toPlanetViewModels(system: StarSystem): PlanetViewModel[] {
  const planetsByOrbit = system.planets
    .map((planet) => ({
      planet,
      angle: Math.atan2(planet.y - system.star.y, planet.x - system.star.x),
      distance: Math.hypot(planet.x - system.star.x, planet.y - system.star.y),
    }))
    .toSorted((firstPlanet, secondPlanet) => firstPlanet.distance - secondPlanet.distance)

  return planetsByOrbit.map(({ planet, angle, distance }) => {
    const distanceAu = Distance.convert(Distance.create(distance, UnitOfDistance.LIGHT_YEARS), UnitOfDistance.ASTRONOMICAL_UNITS).value
    const orbitIndex = Math.round(distanceAu / ORBIT_SPACING_AU) - 1
    const orbitRadius = INNER_ORBIT_RADIUS + ORBIT_SPACING * orbitIndex

    return {
      ...planet,
      radius: PLANET_RADII[planet.size],
      orbitRadius,
      x: CENTER + Math.cos(angle) * orbitRadius,
      y: CENTER + Math.sin(angle) * orbitRadius,
    }
  })
}
