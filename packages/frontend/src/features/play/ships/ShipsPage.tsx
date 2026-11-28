import type { PlayerView } from "@api-types"
import { useMemo, useState, type ReactElement } from "react"
import { canAfford } from "shared/domain/games/credits.ts"
import { SHIP_NAMES } from "shared/domain/world/ships/Ship.ts"
import { quoteTravel, type BodyRef, type TravelBody, type TravelRoute } from "shared/domain/world/ships/travel.ts"
import { Button } from "@/components/button.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useMoveShip } from "@/lib/api/useMoveShip.ts"
import { formatCredits } from "@/lib/formatCredits.ts"
import { CargoManifest } from "./CargoManifest.tsx"
import { ShipClaim } from "./ShipClaim.tsx"
import { ShipLoad } from "./ShipLoad.tsx"
import { ShipUnload } from "./ShipUnload.tsx"
import { bodyLabel, RouteFacts, travelNumber, UnderwayDetails } from "./TravelDetails.tsx"

type VisibleShip = PlayerView["ships"][number]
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
  const { playerView, gameDetails } = usePlayGameContext()
  const mine = playerView.ships.filter((ship) => ship.ownerPlayerId === playerView.player.id)
  const selected = mine.find((ship) => ship.id === initialShipId) ?? mine[0]
  const selectedId = selected?.id ?? ""
  const sightings = playerView.ships.filter((ship) => ship.ownerPlayerId !== playerView.player.id)
  const bodies = useMemo(
    () =>
      playerView.galaxy.systems.flatMap(({ star, planets }): TravelBody[] => [
        { kind: "star", id: star.id, coordinates: star.coordinates, name: star.name, x: star.x, y: star.y },
        ...planets.map((planet): TravelBody => ({
          kind: "planet",
          id: planet.id,
          coordinates: planet.coordinates,
          name: planet.name,
          x: planet.x,
          y: planet.y,
        })),
      ]),
    [playerView.galaxy],
  )
  const destination = bodies.find((body) => body.kind === bodyKind && body.id === bodyId)
  return (
    <section className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-2xl space-y-4">
        <h1 className="font-heading text-3xl font-semibold">Ships</h1>
        {playerView.ending === null && destination !== undefined && <p className="font-medium">Move here · {bodyLabel(destination)}</p>}
        <label className="flex flex-wrap items-center gap-3 text-sm">
          Ship
          <select
            className="rounded border border-border bg-background px-3 py-2"
            value={selectedId}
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
        {selected !== undefined && <ShipMovement key={selected.id} ship={selected} bodies={bodies} initialDestination={destination} />}
        {sightings.length > 0 && (
          <section aria-label="Ship sightings" className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-semibold">Ship sightings</h2>
            <ul className="divide-y divide-border/50">
              {sightings.map((ship) => (
                <li key={ship.id} className="flex flex-wrap justify-between gap-3 py-2">
                  <span>
                    {SHIP_NAMES[ship.type]} {ship.id}
                  </span>
                  <span>{sightingLocation(ship, bodies)}</span>
                  <CargoManifest cargo={ship.cargo} players={gameDetails.players} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  )
}
function sightingLocation(ship: VisibleShip, bodies: readonly TravelBody[]): string {
  if (ship.position !== null) {
    return `x ${travelNumber(ship.position.x)}, y ${travelNumber(ship.position.y)} LY`
  }
  const station = bodies.find((body) => (body.kind === "planet" ? body.id === ship.planetId : body.id === ship.starId))
  return station === undefined ? "" : bodyLabel(station)
}
function ShipMovement({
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
  const origin = bodies.find((body) => (body.kind === "star" ? body.id === ship.starId : body.id === ship.planetId))
  const open = playerView.ending === null
  return (
    <article aria-label={`${SHIP_NAMES[ship.type]} ${ship.id}`} className="space-y-4 rounded-xl border border-border/70 bg-card p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-heading text-xl font-semibold">
          {SHIP_NAMES[ship.type]} {ship.id}
        </h2>
        <span className="text-sm tabular-nums">{formatCredits(playerView.availableCredits)} credits available</span>
      </header>
      <CargoManifest cargo={ship.cargo} players={gameDetails.players} />
      {open && <ShipCargoActions ship={ship} origin={origin} />}
      {ship.trip !== null ? (
        <UnderwayDetails trip={ship.trip} />
      ) : (
        <>
          {origin !== undefined && (
            <p>
              <span className="text-muted-foreground">Current station</span> · {bodyLabel(origin)}
            </p>
          )}
          {open && (
            <StationPlanning
              ship={ship}
              origin={origin}
              bodies={bodies}
              initialDestination={initialDestination}
              address={address}
              setAddress={setAddress}
              mutation={mutation}
            />
          )}
        </>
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
type MoveDraft = {
  address: string
  setAddress: (value: string) => void
  ship: VisibleShip
  origin: TravelBody | undefined
  bodies: TravelBody[]
  initialDestination: TravelBody | undefined
  mutation: ReturnType<typeof useMoveShip>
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
function destinationAtAddress({ address, initialDestination, bodies }: Pick<MoveDraft, "address" | "initialDestination" | "bodies">): {
  destination: TravelBody | undefined
  ambiguous: boolean
} {
  const matches = address.trim() === "" ? [] : bodies.filter((body) => body.coordinates === address.trim())
  const destination = initialDestination?.coordinates === address ? initialDestination : matches.length === 1 ? matches[0] : undefined
  return { destination, ambiguous: matches.length > 1 }
}
function travelDraft(
  ship: VisibleShip,
  origin: TravelBody | undefined,
  destination: TravelBody | undefined,
  ambiguous: boolean,
): { route?: TravelRoute; message?: string } {
  if (destination === undefined || origin === undefined) {
    return { message: ambiguous ? "Use Move here on the intended body to distinguish this address." : "Enter a complete known address." }
  }
  if (origin.kind === destination.kind && origin.id === destination.id) {
    return { message: "Choose a different body." }
  }
  return {
    route: quoteTravel(
      origin,
      destination,
      ship,
      ship.cargo.map((item) => item.mass),
    ),
  }
}
function MovePlanner(props: MoveDraft): ReactElement {
  const { ship, address, setAddress, mutation } = props
  const { playerView, canTakeAction } = usePlayGameContext()
  const disabled = !canTakeAction || mutation.isPending
  const { destination, ambiguous } = destinationAtAddress(props)
  const draft = travelDraft(ship, props.origin, destination, ambiguous)
  const route = ship.order?.route ?? draft.route
  return (
    <>
      {ship.order === null && (
        <>
          <label className="block text-sm">
            Destination coordinates
            <input
              className="mt-1 block w-full rounded border border-border bg-background px-3 py-2"
              value={address}
              onChange={(event) => {
                setAddress(event.target.value)
              }}
              disabled={disabled}
              placeholder="Enter a star or planet address"
            />
          </label>
          {address !== "" && draft.message !== undefined && <p className="text-sm text-muted-foreground">{draft.message}</p>}
        </>
      )}
      {route !== undefined && (
        <MoveRoute
          ship={ship}
          route={route}
          mutation={mutation}
          clearAddress={() => {
            setAddress("")
          }}
          disabled={disabled}
          available={playerView.availableCredits}
        />
      )}
    </>
  )
}
function MoveRoute({
  ship,
  route,
  mutation,
  clearAddress,
  disabled,
  available,
}: {
  ship: VisibleShip
  route: TravelRoute
  mutation: MoveDraft["mutation"]
  clearAddress: () => void
  disabled: boolean
  available: string
}): ReactElement {
  const { playerView } = usePlayGameContext()
  const target = playerView.turn === null ? null : { gameId: playerView.gameId, turn: playerView.turn }
  const affordable = canAfford(available, route.cost)
  const title = ship.order === null ? "Move preview" : "Planned move"
  return (
    <section aria-label={title}>
      <h3 className="font-heading text-lg font-semibold">{title}</h3>
      <RouteFacts route={route} />
      {ship.order === null ? (
        <div className="mt-3 flex items-center gap-3">
          <Button
            disabled={disabled || !affordable}
            onClick={() => {
              if (target === null) {
                return
              }
              mutation.mutate({
                ...target,
                action: "submit",
                shipId: ship.id,
                destination: { kind: route.destination.kind, id: route.destination.id },
              })
            }}
          >
            Submit move
          </Button>
          {!affordable && <span className="text-sm">Insufficient available credits.</span>}
        </div>
      ) : (
        <Button
          className="mt-3"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            if (ship.order !== null && target !== null) {
              mutation.mutate(
                { ...target, action: "cancel", orderId: ship.order.id },
                {
                  onSuccess: () => {
                    clearAddress()
                  },
                },
              )
            }
          }}
        >
          Cancel move
        </Button>
      )}
    </section>
  )
}
