import type { ReactElement, ReactNode } from "react"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { ShipMarker } from "./ShipMarker.tsx"
import { ShipOrders, type OrderActions } from "./ShipOrders.tsx"
import { arrivalTime } from "./shipPresentation.ts"
import type { StationedShip } from "./stationedShips.ts"

export function ShipDetails({
  entry,
  location,
  transit,
  actions,
  canStart = true,
}: {
  entry: StationedShip
  location?: string | undefined
  transit?: { origin: string; destination: string } | undefined
  actions?: OrderActions | undefined
  canStart?: boolean
}): ReactElement {
  const { ship, own, color, name, ownerName } = entry
  const { mass, thrust, cargoSlots } = ShipTraits[ship.type]
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-3">
        <ShipMarker size={38} type={ship.type} color={color} own={own} />
        <div className="min-w-0 wrap-anywhere">
          <h2 className="font-heading text-xl font-semibold">{name}</h2>
          <p className="text-muted-foreground">
            {ownerName}
            {location !== undefined && <> · {location}</>}
          </p>
        </div>
      </div>
      {ship.navigation.type === NavigationStateType.IN_TRANSIT && transit !== undefined && (
        <dl className="divide-y">
          <ShipFact label="Status">In transit</ShipFact>
          <ShipFact label="Origin">{transit.origin}</ShipFact>
          <ShipFact label="Destination">{transit.destination}</ShipFact>
          <ShipFact label="Arrives in">{arrivalTime(ship.navigation)}</ShipFact>
        </dl>
      )}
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
      {own && actions !== undefined && ship.navigation.type === NavigationStateType.STATIONED && (
        <ShipOrders entry={entry} actions={actions} canStart={canStart} />
      )}
    </div>
  )
}

function ShipFact({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex justify-between gap-3 py-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium wrap-anywhere tabular-nums">{children}</dd>
    </div>
  )
}
