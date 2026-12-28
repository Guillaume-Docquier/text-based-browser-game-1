import { CircleDot, Navigation } from "lucide-react"
import type { ReactElement } from "react"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { ShipMarker } from "./ShipMarker.tsx"
import { ShipOrders, type OrderActions } from "./ShipOrders.tsx"
import { MapBodyLink, ShipRoute, type MapNavigation } from "./ShipRoute.tsx"
import type { ShipEntry } from "./stationedShips.ts"

export function ShipDetails({
  entry,
  map,
  actions,
  canStart = true,
}: {
  entry: ShipEntry
  map?: MapNavigation
  actions?: OrderActions | undefined
  canStart?: boolean
}): ReactElement {
  const { ship, own, color, name, ownerName } = entry
  const { mass, thrust, cargoSlots } = ShipTraits[ship.type]
  const pinned = map?.pinned ?? actions !== undefined
  const showOrder = pinned && own && entry.station !== undefined
  const content = (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-3">
        <ShipMarker size={38} type={ship.type} color={color} own={own} />
        <div className="min-w-0 wrap-anywhere">
          <h2 className="font-heading text-xl font-semibold">{name}</h2>
          <p className="text-muted-foreground">{ownerName}</p>
        </div>
      </div>
      <dl className="grid grid-cols-3 divide-x border-y py-2.5 font-medium tabular-nums">
        <div>
          <dt className="text-xs font-normal text-muted-foreground">Mass</dt>
          <dd>{mass}</dd>
        </div>
        <div className="text-center">
          <dt className="text-xs font-normal text-muted-foreground">Thrust</dt>
          <dd>{thrust}</dd>
        </div>
        <div className="text-right">
          <dt className="text-xs font-normal text-muted-foreground">Cargo</dt>
          <dd>
            {cargoSlots} {cargoSlots === 1 ? "slot" : "slots"}
          </dd>
        </div>
      </dl>
      {map !== undefined && <ShipNavigation entry={entry} map={map} />}
      {showOrder && <ShipOrders entry={entry} actions={actions} canStart={canStart} map={map} />}
    </div>
  )
  return map === undefined ? (
    content
  ) : (
    <section
      aria-label="Ship details"
      aria-live="polite"
      className={`${map.pinned ? "" : "pointer-events-none"} absolute right-4 top-[calc(var(--hud,48px)+1rem)] max-h-[calc(100%-var(--hud,48px)-5rem)] w-80 max-w-[calc(100%-var(--dock,0px)-2rem)] overflow-y-auto rounded-lg border bg-card px-5 py-4 text-card-foreground shadow-xl max-sm:mt-12`}
    >
      {content}
    </section>
  )
}

function ShipNavigation({ entry, map }: { entry: ShipEntry; map: MapNavigation }): ReactElement | null {
  if (map.pinned && entry.departure?.state === "committed") {
    return null
  }
  if (entry.station !== undefined) {
    return (
      <div className="flex items-center justify-between gap-3 not-last:border-b not-last:pb-3">
        <h3 className="flex items-center gap-1.5 font-heading text-base font-semibold">
          <CircleDot aria-hidden className="size-4 text-muted-foreground" />
          Stationed
        </h3>
        <div className="flex min-w-0 flex-col items-end text-right font-medium wrap-anywhere">
          {entry.station.name}
          <MapBodyLink body={entry.station} map={map} />
        </div>
      </div>
    )
  }
  const route = "origin" in entry ? entry : undefined
  return (
    <>
      <h3 className="flex items-center gap-1.5 font-heading text-base font-semibold">
        <Navigation aria-hidden className="size-4 text-muted-foreground" />
        In transit
      </h3>
      <ShipRoute route={route} map={map} />
      <dl className="flex justify-between gap-3 border-t pt-2">
        <dt className="text-muted-foreground">Arrives in</dt>
        <dd className="font-medium tabular-nums">{route?.arrival ?? "Unknown"}</dd>
      </dl>
    </>
  )
}
