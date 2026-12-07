import { useEffect, useMemo, type ReactElement } from "react"
import { SHIP_NAMES } from "shared/domain/world/ships/Ship.ts"
import type { BodyRef, TravelBody } from "shared/domain/world/ships/travel.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { CargoManifest } from "./CargoManifest.tsx"
import { travelBodies, shipStation, type VisibleShip } from "./fleetNavigation.ts"
import { ShipMovement } from "./ShipMovement.tsx"
import { bodyLabel, travelNumber } from "./TravelDetails.tsx"
export function ShipsPage({
  initialShipId,
  bodyKind,
  bodyId,
  selectShip,
}: {
  selectShip: (id: string) => void
  initialShipId: string | undefined
  bodyKind: BodyRef["kind"] | undefined
  bodyId: string | undefined
}): ReactElement {
  const { playerView, planning, privatePlanning } = usePlayGameContext()
  const mine = playerView.ships.filter((ship) => ship.ownerPlayerId === playerView.player.id)
  const sightings = playerView.ships.filter((ship) => ship.ownerPlayerId !== playerView.player.id)
  const bodies = useMemo(() => travelBodies(playerView.galaxy), [playerView.galaxy])
  const destination = bodies.find((body) => body.kind === bodyKind && body.id === bodyId)
  const eligible = destination === undefined ? undefined : planning.turnPlan?.shipsForDestination(destination)
  const fleet =
    destination === undefined
      ? mine
      : mine.filter((ship) => {
          const accepted = planning.moves.get(ship.id)?.route.destination
          return (
            ship.id === initialShipId ||
            eligible?.includes(ship.id) === true ||
            (accepted?.id === destination.id && accepted.kind === destination.kind)
          )
        })
  const selected = fleet.find((ship) => ship.id === initialShipId) ?? fleet[0]
  const destinationShip = destination !== undefined && privatePlanning !== undefined ? selected?.id : undefined
  useEffect(() => {
    if (destinationShip !== undefined && initialShipId !== destinationShip) {
      selectShip(destinationShip)
    }
  }, [destinationShip, initialShipId, selectShip])
  return (
    <section className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-2xl space-y-4">
        <h1 className="font-heading text-3xl font-semibold">Ships</h1>
        {playerView.ending === null && destination !== undefined && <p className="font-medium">Move here · {bodyLabel(destination)}</p>}
        {fleet.length > 0 ? (
          <FleetPicker mine={fleet} selected={selected?.id ?? ""} selectShip={selectShip} />
        ) : (
          destination !== undefined && <p>No ship available for this destination.</p>
        )}
        {selected !== undefined && (
          <ShipMovement key={`${selected.id}-${playerView.turn}`} ship={selected} bodies={bodies} initialDestination={destination} />
        )}
        <ShipSightings sightings={sightings} bodies={bodies} />
      </div>
    </section>
  )
}
function sightingLocation(ship: VisibleShip, bodies: readonly TravelBody[]): string {
  if (ship.position !== null) {
    return `x ${travelNumber(ship.position.x)}, y ${travelNumber(ship.position.y)} LY`
  }
  const station = shipStation(ship, bodies)
  return station === undefined ? "" : bodyLabel(station)
}

function FleetPicker({
  mine,
  selected,
  selectShip,
}: {
  mine: readonly VisibleShip[]
  selected: string
  selectShip: (id: string) => void
}): ReactElement {
  return (
    <label className="flex flex-wrap items-center gap-3 text-sm">
      Ship
      <select
        className="rounded border border-border bg-background px-3 py-2"
        value={selected}
        onChange={(event) => {
          selectShip(event.target.value)
        }}
      >
        {mine.map((ship) => (
          <option key={ship.id} value={ship.id}>
            {SHIP_NAMES[ship.type]} {ship.id} · {ship.trip === null ? "Stationed" : "Underway"}
          </option>
        ))}
      </select>
    </label>
  )
}
function ShipSightings({ sightings, bodies }: { sightings: readonly VisibleShip[]; bodies: readonly TravelBody[] }): ReactElement | null {
  const { gameDetails } = usePlayGameContext()
  if (sightings.length === 0) {
    return null
  }
  return (
    <section aria-label="Ship sightings" className="rounded-xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-semibold">Ship sightings</h2>
      <ul className="divide-y divide-border/50">
        {sightings.map((ship) => (
          <li key={ship.id} className="flex flex-wrap justify-between gap-3 py-2">
            <span>
              {SHIP_NAMES[ship.type]} {ship.id}
            </span>
            <span>{sightingLocation(ship, bodies)}</span>
            <CargoManifest rows={ship.cargo.map((item) => ({ item }))} players={gameDetails.players} />
          </li>
        ))}
      </ul>
    </section>
  )
}
