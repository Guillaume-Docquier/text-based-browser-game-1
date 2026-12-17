import type { ReactElement, ReactNode } from "react"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { MoveShip, type OrderActions } from "./MoveShip.tsx"
import { arrivalTime } from "./shipPresentation.ts"
import type { StationedShip } from "./stationedShips.ts"

export function ShipDetails({
  entry,
  children,
  actions,
  canStart = true,
}: {
  entry: StationedShip
  children?: ReactNode
  actions?: OrderActions | undefined
  canStart?: boolean
}): ReactElement {
  const { mass, thrust, cargoSlots } = ShipTraits[entry.ship.type]
  return (
    <>
      <h2 className="font-heading text-xl font-semibold">{entry.name}</h2>
      <dl className="mt-2 divide-y">
        <ShipFact label="Owner">{entry.ownerName}</ShipFact>
        {children}
        {entry.ship.navigation.type === NavigationStateType.IN_TRANSIT && (
          <ShipFact label="Arrives in">{arrivalTime(entry.ship.navigation)}</ShipFact>
        )}
        <ShipFact label="Mass">{mass}</ShipFact>
        <ShipFact label="Thrust">{thrust}</ShipFact>
        <ShipFact label="Cargo size">
          {cargoSlots} {cargoSlots === 1 ? "slot" : "slots"}
        </ShipFact>
      </dl>
      {entry.own && actions !== undefined && entry.ship.navigation.type === NavigationStateType.STATIONED && (
        <MoveShip entry={entry} actions={actions} canStart={canStart} />
      )}
    </>
  )
}

export function ShipFact({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex justify-between gap-3 py-2 text-sm @4xl:py-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium wrap-anywhere tabular-nums">{children}</dd>
    </div>
  )
}
