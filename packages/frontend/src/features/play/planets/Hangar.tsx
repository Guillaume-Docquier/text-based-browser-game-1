import { cn } from "cn"
import { Flag } from "lucide-react"
import type { ReactElement } from "react"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { ScrollArea } from "@/components/scroll-area.tsx"
import { CargoCells } from "../cargo/CargoGrid.tsx"
import { inventoryName } from "../cargo/useCargo.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import { ShipMarker } from "../ships/ShipMarker.tsx"
import type { Claim, Departure, StationEntry } from "../ships/stationedShips.ts"
import type { SelectionControls } from "./usePlanetSelection.ts"

export function Hangar({
  ships,
  selected,
  onPreview,
  onSelect,
}: {
  ships: readonly StationEntry[]
} & SelectionControls<ShipId>): ReactElement {
  return (
    <section aria-label="Hangar" className="flex min-h-0 min-w-0 flex-col gap-2 p-5">
      <h2 className="font-heading text-lg font-semibold">Hangar</h2>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-wrap gap-2 pr-3">
          {ships.map((entry) => {
            const { ship, name, ownerName, color, own, departure, claim } = entry
            const order = departure ?? claim
            return (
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
                    order === undefined ? "group-aria-pressed:bg-primary" : "group-aria-pressed:inset-1",
                  )}
                >
                  {order !== undefined && (
                    <svg
                      className={cn(
                        "block size-full rounded-[4px]",
                        orderStyle[order.state].outline,
                        order.state === "committed" && "text-amber-400/10",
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
                        strokeDasharray={orderStyle[order.state].dash}
                      />
                    </svg>
                  )}
                </span>
                <ShipMarker kind="ship" size={50} shipType={ship.type} color={color} own={own} />
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {name}
                    <span aria-hidden>{inventoryName(entry, ships).slice(name.length)}</span>
                  </span>
                  <span
                    className={cn(
                      "block truncate text-muted-foreground",
                      order === undefined && "group-aria-pressed:text-primary-foreground",
                    )}
                  >
                    {ownerName}
                  </span>
                  {ShipTraits[ship.type].cargoSlots > 0 && <CargoCells ship={ship} />}
                  <OrderPill order={order} />
                </span>
              </button>
            )
          })}
        </div>
      </ScrollArea>
    </section>
  )
}

function OrderPill({ order }: { order: Departure | Claim | undefined }): ReactElement | null {
  if (order === undefined) {
    return null
  }
  const destination = order.type === OrderType.MOVE_SHIP ? order.destination : undefined
  const showCoordinates = destination?.body.state === ObservationState.UNKNOWN
  return (
    <span
      className={cn(
        "mt-1 block w-fit max-w-full rounded-md px-2 text-xs font-semibold",
        orderStyle[order.state].pill,
        destination !== undefined && !showCoordinates && "truncate",
      )}
    >
      {destination === undefined ? (
        <>
          <Flag aria-hidden className="mr-1 inline size-3 align-text-bottom" fill="currentColor" />
          Claim
        </>
      ) : (
        `→ ${showCoordinates ? destination.label : destination.name}`
      )}
    </span>
  )
}
