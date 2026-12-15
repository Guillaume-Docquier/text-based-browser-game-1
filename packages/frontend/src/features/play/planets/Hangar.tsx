import type { ReactElement } from "react"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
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
        {ships.map(({ ship, name, ownerName, color, own }) => (
          <button
            key={ship.id}
            type="button"
            className="flex h-fit cursor-pointer items-center gap-3 rounded-md border bg-card px-3 py-2 text-left text-sm hover:border-foreground focus-visible:outline-primary aria-pressed:border-primary aria-pressed:bg-primary/10"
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
            <ShipMarker size={50} type={ship.type} color={color} own={own} />
            <span>
              <span className="block font-semibold">{name}</span>
              <span className="block text-muted-foreground">{ownerName}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
