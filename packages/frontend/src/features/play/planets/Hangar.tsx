import { cn } from "cn"
import type { ReactElement } from "react"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import { ShipMarker } from "../ships/ShipMarker.tsx"
import type { StationedShip } from "../ships/stationedShips.ts"

export function Hangar({
  ships,
  selected,
  onPreview,
  onSelect,
}: {
  ships: readonly StationedShip[]
  selected: ShipId | undefined
  onPreview: (id: ShipId | undefined) => void
  onSelect: (id: ShipId) => void
}): ReactElement {
  return (
    <section aria-label="Hangar" className="flex min-h-0 min-w-0 flex-col gap-2 p-5">
      <h2 className="font-heading text-lg font-semibold">Hangar</h2>
      <div className="flex min-h-0 flex-wrap gap-2 overflow-auto">
        {ships.map(({ ship, name, ownerName, color, own, departure }) => (
          <button
            key={ship.id}
            type="button"
            className={cn(
              "relative flex h-22 w-52 cursor-pointer items-center gap-3 rounded-md border bg-card px-3 py-2 text-left text-sm hover:ring-1 focus-visible:outline-primary aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-inset",
              departure !== undefined && "border-transparent",
            )}
            aria-pressed={selected === ship.id}
            onMouseEnter={() => {
              onPreview(ship.id)
            }}
            onMouseLeave={() => {
              onPreview(undefined)
            }}
            onClick={() => {
              onSelect(ship.id)
            }}
          >
            {departure !== undefined && (
              <svg
                aria-hidden
                className={cn("pointer-events-none absolute inset-0 size-full rounded-md", orderStyle[departure.state].outline)}
              >
                <rect
                  x="0"
                  y="0"
                  width="100%"
                  height="100%"
                  rx="6"
                  strokeWidth="3"
                  pathLength="300"
                  strokeDasharray={orderStyle[departure.state].dash}
                />
              </svg>
            )}
            <ShipMarker size={50} type={ship.type} color={color} own={own} />
            <span className="relative min-w-0">
              <span className="block font-semibold">{name}</span>
              <span className="block truncate text-muted-foreground">{ownerName}</span>
              {departure !== undefined && (
                <span
                  className={cn(
                    "mt-1 block w-fit max-w-full truncate rounded-md px-2 text-xs font-semibold",
                    orderStyle[departure.state].pill,
                  )}
                >
                  → {departure.destination.body.name}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
