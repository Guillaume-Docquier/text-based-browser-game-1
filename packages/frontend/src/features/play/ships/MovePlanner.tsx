import type { ReactElement } from "react"
import { canAfford } from "shared/domain/games/credits.ts"
import type { TravelBody, TravelRoute } from "shared/domain/world/ships/travel.ts"
import { Button } from "@/components/button.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import type { useOrderAction } from "../actions/useOrderAction.ts"
import { destinationAtAddress, travelDraft, type VisibleShip } from "./fleetNavigation.ts"
import { RouteFacts } from "./TravelDetails.tsx"
export type MoveDraft = {
  address: string
  setAddress: (value: string) => void
  ship: VisibleShip
  origin: TravelBody | undefined
  bodies: TravelBody[]
  initialDestination: TravelBody | undefined
  mutation: ReturnType<typeof useOrderAction>
}
export function MovePlanner(props: MoveDraft): ReactElement {
  const { ship, address, setAddress, mutation } = props
  const { canTakeAction, planning } = usePlayGameContext()
  const disabled = !canTakeAction || mutation.isPending
  const { destination, ambiguous } = destinationAtAddress(props)
  const draft = travelDraft(ship, props.origin, destination, ambiguous)
  const order = planning.moves.get(ship.id)
  const route = order?.route ?? draft.route
  return (
    <>
      {order === undefined && (
        <>
          <DestinationInput address={address} setAddress={setAddress} disabled={disabled} />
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
          available={planning.available}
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
  const { planning } = usePlayGameContext()
  const order = planning.moves.get(ship.id)
  const affordable = canAfford(available, route.cost)
  function submit(): void {
    mutation.submit({
      type: "movement",
      shipId: ship.id,
      destination: { kind: route.destination.kind, id: route.destination.id },
    })
  }
  function cancel(): void {
    if (order === undefined) {
      return
    }
    mutation.cancel(order.id, clearAddress)
  }
  const title = order === undefined ? "Move preview" : "Planned move"
  return (
    <section aria-label={title}>
      <h3 className="font-heading text-lg font-semibold">{title}</h3>
      <RouteFacts route={route} />
      {order === undefined ? (
        <SubmitMove disabled={disabled} affordable={affordable} onSubmit={submit} />
      ) : (
        <Button className="mt-3" variant="outline" disabled={disabled} onClick={cancel}>
          Cancel move
        </Button>
      )}
    </section>
  )
}

function DestinationInput({
  address,
  setAddress,
  disabled,
}: Pick<MoveDraft, "address" | "setAddress"> & { disabled: boolean }): ReactElement {
  return (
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
  )
}

function SubmitMove({ disabled, affordable, onSubmit }: { disabled: boolean; affordable: boolean; onSubmit: () => void }): ReactElement {
  return (
    <div className="mt-3 flex items-center gap-3">
      <Button disabled={disabled || !affordable} onClick={onSubmit}>
        Submit move
      </Button>
      {!affordable && <span className="text-sm">Insufficient available credits.</span>}
    </div>
  )
}
