import type { ReactElement } from "react"
import {
  type Departure,
  type MapOrders,
  type Point,
  type RouteDrawing,
  systemDeparture,
  galaxyDeparture,
  stationPoint,
  galaxyPoint,
} from "./mapOrders.ts"
import { CENTER, type SystemLayout } from "./star-system/systemLayout.ts"

function Label({
  point,
  size,
  text,
  below = false,
  align = "middle",
  color = "#f8fafc",
}: {
  point: Point
  size: number
  text: string
  below?: boolean
  align?: "start" | "middle" | "end"
  color?: string
}): ReactElement {
  return (
    <text
      x={point.x}
      y={point.y + size * (below ? 21 : -13)}
      fontSize={14 * size}
      textAnchor={align}
      fontWeight={600}
      fill={color}
      stroke="#05080f"
      strokeWidth={4 * size}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {text}
    </text>
  )
}

function ShipMarker({ point, size }: { point: Point; size: number }): ReactElement {
  return (
    <path
      transform={`translate(${point.x} ${point.y}) scale(${size})`}
      d="M 0 -7 L 6 6 L 0 3 L -6 6 Z"
      stroke="#05080f"
      strokeWidth="1.5"
      fill="#f8fafc"
    />
  )
}

export function RouteOverlay({ departure, drawing, size }: { departure: Departure; drawing: RouteDrawing; size: number }): ReactElement {
  const { status, shipId, route } = departure
  const { origin, destination, end, showOrigin, showDestination, showEnd } = drawing
  const color = status === "Draft" ? "#fbbf24" : "#67e8f9"
  const near = Math.abs(origin.x - destination.x) < 140 * size && Math.abs(origin.y - destination.y) < 35 * size
  const originOnLeft = origin.x <= destination.x
  const arrived = departure.segment.station !== null
  const title = `${status} departure for ${shipId}`
  return (
    <g role="group" aria-label={title} pointerEvents="none">
      <title>
        {title} · {route.origin.name} to {route.destination.name}
      </title>
      <line
        x1={origin.x}
        y1={origin.y}
        x2={destination.x}
        y2={destination.y}
        stroke={color}
        strokeWidth="1.5"
        strokeDasharray="2 4"
        opacity=".65"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1={origin.x}
        y1={origin.y}
        x2={end.x}
        y2={end.y}
        stroke={color}
        strokeWidth="2.5"
        strokeDasharray={status === "Draft" ? "6 3" : undefined}
        vectorEffect="non-scaling-stroke"
      />
      {showDestination && (
        <g>
          <circle cx={destination.x} cy={destination.y} r={8 * size} fill="none" stroke={color} strokeWidth={1.5 * size} />
          <Label
            point={destination}
            size={size}
            align={near && showOrigin ? (originOnLeft ? "start" : "end") : "middle"}
            text={showOrigin ? route.destination.name : `${shipId} → ${route.destination.name}`}
          />
        </g>
      )}
      {showOrigin && (
        <g aria-label={`Current position of ${shipId} at ${route.origin.name}`} role="img">
          <ShipMarker point={origin} size={size} />
          <Label
            point={origin}
            size={size}
            align={near ? (originOnLeft ? "end" : "start") : "middle"}
            text={`${shipId} at ${route.origin.name}`}
          />
        </g>
      )}
      {showEnd && (
        <g aria-label="End of this turn" role="img">
          <path transform={`translate(${end.x} ${end.y}) scale(${size})`} d="M 0 -5 L 5 0 L 0 5 L -5 0 Z" fill={color} stroke="#05080f" />
          <Label point={end} size={size} below color={color} text={`${status} · Turn end${arrived ? " · Arrival" : ""}`} />
        </g>
      )}
      {!showEnd && (
        <Label
          point={showOrigin ? origin : destination}
          size={size}
          below
          color={color}
          text={`${status} · ${showOrigin ? "To " + route.destination.name : "From " + route.origin.name}`}
        />
      )}
    </g>
  )
}

function shipPosition(position: MapOrders["positions"][number], layout: SystemLayout | undefined): Point | undefined {
  if (layout === undefined) {
    return galaxyPoint(position.system?.star ?? position.point)
  }
  if (position.station !== undefined) {
    return stationPoint(layout, position.station)
  }
  const x = (position.point.x - layout.star.x) * layout.scale
  const y = (position.point.y - layout.star.y) * layout.scale
  return Math.max(Math.abs(x), Math.abs(y)) < layout.viewRadius ? { x: CENTER + x, y: CENTER + y } : undefined
}

function shipGroups(
  positions: MapOrders["positions"],
  drawn: Set<string>,
  layout: SystemLayout | undefined,
): Map<string, { point: Point; ships: string[] }> {
  const stations = new Map<string, { point: Point; ships: string[] }>()
  for (const position of positions) {
    if (drawn.has(position.id)) {
      continue
    }
    const point = shipPosition(position, layout)
    if (point === undefined) {
      continue
    }
    const key = point.x + "," + point.y
    const group = stations.get(key)
    if (group !== undefined) {
      group.ships.push(position.id)
    } else {
      stations.set(key, { point, ships: [position.id] })
    }
  }
  return stations
}

export function MapDepartures({ orders, zoom, layout }: { orders: MapOrders; zoom: number; layout?: SystemLayout }): ReactElement {
  const size = (layout === undefined ? 1.9 : layout.viewRadius / 320) / zoom
  const drawn = new Set<string>()
  const routes = orders.departures.flatMap((departure) => {
    if (layout === undefined && departure.originSystem.star.id === departure.destinationSystem.star.id) {
      return []
    }
    const drawing = layout === undefined ? galaxyDeparture(departure) : systemDeparture(departure, layout)
    if (drawing === undefined) {
      return []
    }
    if (drawing.showOrigin) {
      drawn.add(departure.shipId)
    }
    return [<RouteOverlay key={departure.shipId} departure={departure} drawing={drawing} size={size} />]
  })
  const stations = shipGroups(orders.positions, drawn, layout)
  return (
    <g pointerEvents="none">
      {Array.from(stations, ([key, { point, ships }]) => (
        <g key={key} role="img" aria-label={"Current position of " + ships.join(", ")}>
          <ShipMarker point={point} size={size} />
          <Label point={point} size={size} text={ships.join(", ")} />
        </g>
      ))}
      {routes}
      {layout !== undefined &&
        orders.claims.map((claim) => {
          const point = layout.planets.find((p) => p.id === claim.planetId)
          if (point === undefined) {
            return null
          }
          const text = `${claim.status} · ${claim.player} if claim succeeds`
          return (
            <g key={claim.planetId} role="img" aria-label={text}>
              <circle
                cx={point.x}
                cy={point.y}
                r={point.radius + 3}
                stroke="#fbbf24"
                strokeWidth="2"
                strokeDasharray="4 3"
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
              <Label point={{ x: point.x, y: point.y - point.radius }} color="#fbbf24" size={size} text={text} />
            </g>
          )
        })}
    </g>
  )
}
