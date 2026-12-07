import type { ReactElement } from "react"
import type { ShipId } from "shared/domain/world/ships/Ship.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { RouteOverlay } from "./MapDepartures.tsx"
import { galaxyDeparture, galaxyPoint, systemDeparture, useMapOrders, type Point } from "./mapOrders.ts"
import { systemLayout, VIEWPORT_CENTER } from "./star-system/systemLayout.ts"

export function DepartureMap({ shipId }: { shipId: ShipId }): ReactElement | null {
  const orders = useMapOrders()
  const { playerView } = usePlayGameContext()
  const departure = orders.departures.find((d) => d.shipId === shipId)
  if (departure === undefined) {
    return null
  }
  const local = departure.originSystem.star.id === departure.destinationSystem.star.id
  const system = departure.originSystem
  const layout = local ? systemLayout(system) : undefined
  const drawing = layout !== undefined ? systemDeparture(departure, layout) : galaxyDeparture(departure)
  if (drawing === undefined) {
    return null
  }
  const { origin, destination } = drawing
  const scale = Math.min(
    320 / Math.max(Math.abs(origin.x - destination.x), 0.000001),
    120 / Math.max(Math.abs(origin.y - destination.y), 0.000001),
  )
  const center = { x: (origin.x + destination.x) / 2, y: (origin.y + destination.y) / 2 }
  const project = (p: Point): Point => ({ x: 300 + (p.x - center.x) * scale, y: 110 + (p.y - center.y) * scale })
  const reference = project(VIEWPORT_CENTER)
  const name = local ? system.star.name : "Galaxy"
  return (
    <svg
      role="group"
      aria-label={name + " departure map"}
      viewBox="0 0 600 220"
      className="my-3 w-full rounded-md border border-border bg-[#05080f]"
    >
      {layout !== undefined ? (
        <g aria-hidden="true">
          {layout.planets.map((planet) => {
            const p = project(planet)
            return (
              <g key={planet.id}>
                <circle cx={reference.x} cy={reference.y} r={planet.orbitRadius * scale} fill="none" stroke="#233a47" />
                <circle cx={p.x} cy={p.y} r="4" fill="#94a3b8" />
              </g>
            )
          })}
          <circle cx={reference.x} cy={reference.y} r="6" fill="#fde047" />
        </g>
      ) : (
        <g aria-hidden="true">
          {playerView.galaxy.systems.flatMap(({ star }) => {
            const p = project(galaxyPoint(star))
            return p.x >= 0 && p.x <= 600 && p.y >= 0 && p.y <= 220
              ? [<circle key={star.id} cx={p.x} cy={p.y} r="1.8" fill="#d1cbb3" />]
              : []
          })}
        </g>
      )}
      <RouteOverlay
        departure={departure}
        drawing={{ ...drawing, origin: project(origin), destination: project(destination), end: project(drawing.end) }}
        size={1}
      />
    </svg>
  )
}
