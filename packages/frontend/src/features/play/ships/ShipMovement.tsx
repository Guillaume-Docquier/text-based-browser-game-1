import { useState, type ReactElement } from "react"
import { SHIP_NAMES } from "shared/domain/world/ships/Ship.ts"
import type { TravelBody } from "shared/domain/world/ships/travel.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useMoveShip } from "@/lib/api/useMoveShip.ts"
import { formatCredits } from "@/lib/formatCredits.ts"
import { CargoManifest } from "./CargoManifest.tsx"
import { shipStation, type VisibleShip } from "./fleetNavigation.ts"
import { MovePlanner, type MoveDraft } from "./MovePlanner.tsx"
import { ShipClaim } from "./ShipClaim.tsx"
import { ShipLoad } from "./ShipLoad.tsx"
import { ShipUnload } from "./ShipUnload.tsx"
import { bodyLabel, UnderwayDetails } from "./TravelDetails.tsx"
export function ShipMovement({
  ship,
  bodies,
  initialDestination,
}: {
  ship: VisibleShip
  bodies: TravelBody[]
  initialDestination: TravelBody | undefined
}): ReactElement {
  const { playerView, gameDetails } = usePlayGameContext()
  const mutation = useMoveShip(playerView.gameId)
  const [address, setAddress] = useState(initialDestination?.coordinates ?? "")
  const origin = shipStation(ship, bodies)
  const open = playerView.ending === null
  return (
    <article aria-label={`${SHIP_NAMES[ship.type]} ${ship.id}`} className="space-y-4 rounded-xl border border-border/70 bg-card p-5">
      <ShipHeader ship={ship} availableCredits={playerView.availableCredits} />
      <CargoManifest cargo={ship.cargo} players={gameDetails.players} />
      {open && <ShipCargoActions ship={ship} origin={origin} />}
      {ship.trip !== null ? (
        <UnderwayDetails trip={ship.trip} />
      ) : (
        <StationDetails open={open} draft={{ ship, origin, bodies, initialDestination, address, setAddress, mutation }} />
      )}
      {mutation.error !== null && <p role="alert">{mutation.error.message}</p>}
    </article>
  )
}

function ShipCargoActions({ ship, origin }: { ship: VisibleShip; origin: TravelBody | undefined }): ReactElement {
  return (
    <>
      {origin !== undefined && ship.cargo.length > 0 && <ShipUnload shipId={ship.id} body={origin} />}
      {ship.planetId !== null && <ShipLoad shipId={ship.id} planetId={ship.planetId} />}
    </>
  )
}
function StationPlanning(props: MoveDraft): ReactElement {
  const { ship } = props
  const { playerView, canTakeAction } = usePlayGameContext()
  const actions = [...playerView.claimOrders, ...playerView.loadOrders, ...playerView.unloadOrders]
  return (
    <>
      {ship.type === "COLONY_SHIP" && ship.planetId !== null && <ShipClaim shipId={ship.id} planetId={ship.planetId} />}
      {!actions.some((o) => o.shipId === ship.id) && <MovePlanner {...props} />}
      {!canTakeAction && <p>Planning closed</p>}
    </>
  )
}

function ShipHeader({ ship, availableCredits }: { ship: VisibleShip; availableCredits: string }): ReactElement {
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-3">
      <h2 className="font-heading text-xl font-semibold">
        {SHIP_NAMES[ship.type]} {ship.id}
      </h2>
      <span className="text-sm tabular-nums">{formatCredits(availableCredits)} credits available</span>
    </header>
  )
}

function StationDetails({ open, draft }: { open: boolean; draft: MoveDraft }): ReactElement {
  const { origin } = draft
  return (
    <>
      {origin !== undefined && (
        <p>
          <span className="text-muted-foreground">Current station</span> · {bodyLabel(origin)}
        </p>
      )}
      {open && <StationPlanning {...draft} />}
    </>
  )
}
