import { type ReactElement, useState } from "react"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import type { OrderActions } from "../ships/MoveShip.tsx"
import { ShipDetails, ShipFact } from "../ships/ShipDetails.tsx"
import { ShipMarker } from "../ships/ShipMarker.tsx"
import { clipSegment, type Marker, type Route, type Segment } from "./shipGeometry.ts"
import type { ViewBounds } from "./useMapPanZoom.ts"

type Selection = {
  selected: ShipId | undefined
  preview: ShipId | undefined
  select: (id: ShipId | undefined) => void
  hover: (id: ShipId | undefined) => void
}
export function useShipSelection(markers: Marker[], initialShipId?: ShipId): Selection {
  const [selected, setSelected] = useState<ShipId | undefined>(initialShipId)
  const [preview, setPreview] = useState<ShipId>()
  if (selected !== undefined && !markers.some((m) => m.entry.ship.id === selected)) {
    setSelected(undefined)
  }
  function select(id: ShipId | undefined): void {
    setPreview(undefined)
    setSelected(id === selected ? undefined : id)
  }
  return { selected, preview, select, hover: setPreview }
}

export function ShipCard({
  markers,
  selection,
  actions,
  galaxy = false,
}: {
  markers: Marker[]
  selection: Selection
  actions: OrderActions | undefined
  galaxy?: boolean
}): ReactElement | null {
  const pinned = selection.selected !== undefined
  const marker = markers.find((m) => m.entry.ship.id === (selection.selected ?? selection.preview))
  if (marker === undefined) {
    return null
  }
  return (
    <section
      aria-label="Ship details"
      aria-live="polite"
      className={`${pinned && actions !== undefined ? "" : "pointer-events-none"} absolute right-4 top-16 max-h-[calc(100%-5rem)] w-80 max-w-[calc(100%-2rem)] overflow-y-auto rounded-lg border bg-card px-5 py-4 text-card-foreground shadow-xl`}
    >
      <ShipDetails entry={marker.entry} actions={pinned ? actions : undefined} canStart={!galaxy}>
        {marker.location !== undefined && <ShipFact label="Location">{marker.location}</ShipFact>}
        {marker.transit !== undefined && (
          <>
            <ShipFact label="Status">In transit</ShipFact>
            <ShipFact label="Origin">{marker.transit.origin}</ShipFact>
            <ShipFact label="Destination">{marker.transit.destination}</ShipFact>
          </>
        )}
      </ShipDetails>
    </section>
  )
}

export function ShipRoutes({ routes, bounds }: { routes: Route[]; bounds: ViewBounds }): ReactElement {
  return (
    <g pointerEvents="none" aria-hidden>
      {routes.map(({ entry, completed, remaining }) => {
        const style = entry.departure === undefined ? undefined : orderStyle[entry.departure.state]
        return (
          <g key={entry.ship.id} stroke={style?.color ?? entry.color} strokeWidth="2">
            {completed !== undefined && <RouteLine segment={completed} bounds={bounds} />}
            {remaining !== undefined && <RouteLine segment={remaining} bounds={bounds} dash={style?.dash ?? "5 3"} />}
          </g>
        )
      })}
    </g>
  )
}
function RouteLine({ segment, bounds, dash }: { segment: Segment; bounds: ViewBounds; dash?: string }): ReactElement | null {
  const visible = clipSegment(segment, bounds)
  if (visible === undefined) {
    return null
  }
  return (
    <line
      x1={visible.from.x}
      y1={visible.from.y}
      x2={visible.to.x}
      y2={visible.to.y}
      strokeOpacity={dash !== undefined ? 1 : 0.45}
      strokeDasharray={dash}
      vectorEffect="non-scaling-stroke"
    />
  )
}

function outsideViewport(x: number, y: number, bounds: ViewBounds): boolean {
  return x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom
}

export function ShipMarkers({
  markers,
  size,
  selection,
  bounds,
}: {
  markers: Marker[]
  size: number
  selection: Selection
  bounds: ViewBounds
}): ReactElement {
  return (
    <>
      {markers.map(({ entry, position: { x, y }, angle, location, transit }) => {
        const { ship, name, ownerName, own, departure } = entry
        if (transit !== undefined && outsideViewport(x, y, bounds)) {
          return null
        }
        const selected = selection.selected === ship.id
        return (
          <g
            key={ship.id}
            transform={`translate(${x - size / 2} ${y - size / 2})`}
            role="button"
            tabIndex={0}
            className="group/ship cursor-pointer outline-none"
            aria-label={`${name}, ${ownerName}, ${location ?? "In transit"}`}
            aria-pressed={selected}
            onPointerEnter={() => {
              selection.hover(ship.id)
            }}
            onPointerLeave={() => {
              selection.hover(undefined)
            }}
            onClick={() => {
              selection.select(ship.id)
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                selection.select(ship.id)
              }
            }}
          >
            <rect width={size} height={size} rx={departure === undefined ? undefined : size / 2} fill="transparent" />
            <ShipMarker
              size={size}
              color={departure !== undefined ? orderStyle[departure.state].color : entry.color}
              own={own}
              type={ship.type}
              angle={angle === undefined ? undefined : 90 + (angle * 180) / Math.PI}
              selected={selected}
              highlighted={ship.id === selection.preview}
            />
          </g>
        )
      })}
    </>
  )
}
