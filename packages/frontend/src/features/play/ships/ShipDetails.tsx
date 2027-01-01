import { CircleDot, Navigation } from "lucide-react"
import type { ReactElement, ReactNode } from "react"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { CargoGrid } from "../cargo/CargoGrid.tsx"
import { TransferCargo } from "../cargo/TransferCargo.tsx"
import { TransferList } from "../cargo/TransferList.tsx"
import { useCargo } from "../cargo/useCargo.ts"
import { orderStyle } from "../orders/orderStyle.ts"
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
  const pinned = map?.pinned ?? actions !== undefined
  const showOrder = pinned && own && entry.station !== undefined
  return (
    <ShipDetailsPanel map={map}>
      <div className="flex items-center gap-3">
        <ShipMarker size={38} type={ship.type} color={color} own={own} />
        <div className="min-w-0 wrap-anywhere">
          <h2 className="font-heading text-xl font-semibold">{name}</h2>
          <p className="text-muted-foreground">{ownerName}</p>
        </div>
      </div>
      <ShipCargo entry={entry} actions={showOrder ? actions : undefined} />
      {map !== undefined && <ShipNavigation entry={entry} map={map} />}
      {showOrder && <ShipOrders entry={entry} actions={actions} canStart={canStart} map={map} />}
    </ShipDetailsPanel>
  )
}

function ShipDetailsPanel({ map, children }: { map: MapNavigation | undefined; children: ReactNode }): ReactElement {
  if (map === undefined) {
    return <div className="space-y-3 text-sm">{children}</div>
  }
  return (
    <section
      aria-label="Ship details"
      aria-live="polite"
      className={`${map.pinned ? "" : "pointer-events-none"} absolute right-4 top-[calc(var(--hud,0px)+1rem)] max-h-[calc(100%-var(--hud,0px)-5rem)] w-80 max-w-[calc(100%-var(--dock,0px)-2rem)] overflow-y-auto rounded-lg border bg-card px-5 py-4 text-card-foreground shadow-xl max-sm:mt-12`}
    >
      <div className="space-y-2 text-sm">{children}</div>
    </section>
  )
}

function ShipCargo({ entry, actions }: { entry: ShipEntry; actions: OrderActions | undefined }): ReactElement {
  const { ship } = entry
  const { thrust, cargoSlots } = ShipTraits[ship.type]
  const cargo = useCargo(ship)
  const mass = ShipRules.totalMass(ship, cargo.projected)
  const changedMass = mass !== ShipRules.totalMass(ship, cargo.actual)
  const location = entry.station?.ref
  const ref = InventoryRef.ship({ shipId: ship.id })

  return (
    <>
      <dl className="grid grid-cols-3 divide-x border-y py-2.5 font-medium tabular-nums">
        <div>
          <dt className="text-xs font-normal text-muted-foreground">Mass</dt>
          <dd style={{ color: changedMass ? orderStyle.committed.color : undefined }}>{mass}</dd>
        </div>
        <div className="text-center">
          <dt className="text-xs font-normal text-muted-foreground">Thrust</dt>
          <dd>{thrust}</dd>
        </div>
        <div className="text-right">
          <dt className="text-xs font-normal text-muted-foreground">Cargo</dt>
          <dd>
            <span style={{ color: cargo.actual.length === cargo.occupied ? undefined : orderStyle.committed.color }}>{cargo.occupied}</span>{" "}
            / {cargoSlots}
          </dd>
        </div>
      </dl>
      {cargoSlots > 0 && (
        <>
          <CargoGrid plan={cargo} />
          {actions !== undefined && location?.type === BodyRefType.PLANET && (
            <>
              <TransferCargo initial={ref} planetId={location.planetId} action={actions.submit} />
              {cargo.transfers.length > 0 && (
                <TransferList planetId={location.planetId} current={ref} transfers={cargo.transfers} action={actions.cancel} />
              )}
            </>
          )}
        </>
      )}
    </>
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
