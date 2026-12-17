import { cn } from "cn"
import type { ReactElement } from "react"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { ScrollArea } from "@/components/scroll-area.tsx"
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
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-wrap gap-2 pr-3">
          {ships.map(({ ship, name, ownerName, color, own, departure }) => (
            <button
              key={ship.id}
              type="button"
              className="group relative isolate flex h-22 w-52 cursor-pointer items-center gap-3 rounded-md bg-border px-3 py-2 text-left text-sm hover:bg-foreground aria-pressed:bg-primary focus-visible:bg-foreground"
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
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-px -z-10 rounded-[5px] bg-card p-0.5 group-focus-visible:inset-1",
                  departure === undefined ? "group-aria-pressed:bg-primary" : "group-aria-pressed:inset-1",
                )}
              >
                {departure !== undefined && (
                  <svg
                    className={cn(
                      "block size-full rounded-[4px]",
                      orderStyle[departure.state].outline,
                      departure.state === "committed" && "text-amber-400/10",
                    )}
                  >
                    <rect
                      x="0"
                      y="0"
                      width="100%"
                      height="100%"
                      rx="4"
                      strokeWidth="3"
                      pathLength="300"
                      strokeDasharray={orderStyle[departure.state].dash}
                    />
                  </svg>
                )}
              </span>
              <ShipMarker size={50} type={ship.type} color={color} own={own} />
              <span className="min-w-0">
                <span className="block font-semibold">{name}</span>
                <span
                  className={cn(
                    "block truncate text-muted-foreground",
                    departure === undefined && "group-aria-pressed:text-primary-foreground",
                  )}
                >
                  {ownerName}
                </span>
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
      </ScrollArea>
    </section>
  )
}
