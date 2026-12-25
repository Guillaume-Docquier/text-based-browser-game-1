import { cn } from "cn"
import { ArrowRight } from "lucide-react"
import type { ReactElement } from "react"
import type { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import type { Destination } from "./destinations.ts"

export type MapNavigation = {
  pinned: boolean
  onSelectBody: ((body: BodyRef) => void) | undefined
}

export function RouteArrow({ committed }: { committed: boolean }): ReactElement {
  if (!committed) {
    return <ArrowRight role="img" aria-label="To" className="size-5 shrink-0 text-muted-foreground" />
  }
  return (
    <svg
      aria-label="Committed destination"
      role="img"
      className="shrink-0"
      width="24"
      height="16"
      fill="none"
      stroke={orderStyle.committed.color}
      strokeWidth="1.5"
    >
      <path d="M1 8h21" strokeDasharray="3 2" />
      <path d="m16 2 6 6-6 6" />
    </svg>
  )
}

export function MapBodyLink({ body, map }: { body: Destination; map: MapNavigation }): ReactElement {
  const ref = body.ref
  return (
    <a
      href={ref.type === BodyRefType.PLANET ? `?planetId=${ref.planetId}` : `?starId=${ref.starId}`}
      className="w-fit text-xs font-medium text-sky-400 tabular-nums underline decoration-sky-400/60 underline-offset-4 hover:text-sky-300"
      tabIndex={map.pinned ? 0 : -1}
      onClick={(event) => {
        const modifiedClick = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
        if (map.onSelectBody === undefined || modifiedClick) {
          return
        }
        event.preventDefault()
        map.onSelectBody(ref)
      }}
    >
      {body.coordinates}
    </a>
  )
}

export function ShipRoute({
  route,
  map,
  committed = false,
}: {
  route: { origin: Destination; destination: Destination } | undefined
  map: MapNavigation
  committed?: boolean
}): ReactElement {
  return (
    <div className={cn("grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 font-medium", committed && "-ml-3.5 [&>:first-child]:pl-3.5")}>
      <Endpoint body={route?.origin} map={map} />
      <div className="row-span-2">
        <RouteArrow committed={committed} />
      </div>
      <Endpoint body={route?.destination} map={map} right />
    </div>
  )
}

function Endpoint({ body, map, right = false }: { body: Destination | undefined; map: MapNavigation; right?: boolean }): ReactElement {
  return (
    <span className={cn("row-span-2 grid min-w-0 grid-rows-subgrid wrap-anywhere", right && "justify-items-end text-right")}>
      {body === undefined ? (
        "???"
      ) : (
        <>
          <span className="text-balance">{body.name}</span>
          <MapBodyLink body={body} map={map} />
        </>
      )}
    </span>
  )
}
