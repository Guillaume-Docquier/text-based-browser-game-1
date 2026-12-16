import type { ReactElement } from "react"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { MoveShip, type OrderActions } from "./MoveShip.tsx"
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
  const { emptyMass, thrust, cargoSlots } = ShipTraits[entry.ship.type]
  const facts = [
    ["Owner", entry.ownerName],
    ...(location === undefined ? [] : [["Location", location]]),
    ...(transit !== undefined
      ? [
          ["Status", "In transit"],
          ["Origin", transit.origin],
          ["Destination", transit.destination],
        ]
      : []),
    ["Mass", emptyMass],
    ["Thrust", thrust],
    ["Cargo size", `${cargoSlots} ${cargoSlots === 1 ? "slot" : "slots"}`],
  ]
  return (
    <>
      <h2 className="font-heading text-xl font-semibold">{entry.name}</h2>
      <dl className="mt-2 divide-y">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 py-2 text-sm @4xl:py-3">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium wrap-anywhere tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {entry.own && actions !== undefined && transit === undefined && <MoveShip entry={entry} actions={actions} canStart={canStart} />}
    </>
  )
}
