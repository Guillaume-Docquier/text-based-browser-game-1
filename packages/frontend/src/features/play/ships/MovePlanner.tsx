import { useEffect, type ReactElement } from "react"
import type { TravelBody } from "shared/domain/world/ships/travel.ts"
import { Button } from "@/components/button.tsx"
import { useOrderDraft, usePlayGameContext } from "@/features/play/PlayContext.tsx"
import type { useOrderAction } from "../actions/useOrderAction.ts"
import { DepartureMap } from "../galaxy/DepartureMap.tsx"
import { destinationAtAddress, type VisibleShip } from "./fleetNavigation.ts"
import { RouteFacts, travelNumber } from "./TravelDetails.tsx"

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
  const { destination, ambiguous } = destinationAtAddress(props)
  const shipId = ship.id
  const kind = destination?.kind
  const id = destination?.id
  const publish = useOrderDraft()
  const accepted = planning.turnPlan?.accepted.find(({ order }) => order.payload.type === "movement" && order.payload.shipId === shipId)
  const editing = canTakeAction && accepted === undefined
  useEffect(() => {
    publish(editing && kind !== undefined && id !== undefined ? { type: "movement", shipId, destination: { kind, id } } : undefined)
  }, [publish, editing, shipId, kind, id])
  const draft = planning.draft
  const departure = (accepted ?? draft)?.effects.find((effect) => effect.type === "depart" && effect.shipId === shipId)
  const disabled = !canTakeAction || mutation.isPending
  const destinations = editing ? planning.turnPlan?.movementDestinations(shipId) : undefined
  const eligibleAddresses = new Set(destinations?.map((body) => body.kind + ":" + body.id))
  const title = accepted === undefined ? "Move preview" : "Planned move"
  return (
    <>
      {accepted === undefined && (
        <label className="block text-sm">
          Destination coordinates
          <input
            className="mt-1 block w-full rounded border border-border bg-background px-3 py-2"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value)
            }}
            list="eligible-destinations"
            disabled={disabled}
            placeholder="Enter a star or planet address"
          />
          <datalist id="eligible-destinations">
            {props.bodies
              .filter((body) => eligibleAddresses.has(body.kind + ":" + body.id))
              .map((body) => (
                <option key={body.kind + body.id} value={body.coordinates}>
                  {body.name}
                </option>
              ))}
          </datalist>
        </label>
      )}
      {address !== "" && accepted === undefined && departure === undefined && (
        <p className="text-sm text-muted-foreground">
          {destination !== undefined
            ? "Choose a different body."
            : ambiguous
              ? "Use Move here on the intended body to distinguish this address."
              : "Enter a complete known address."}
        </p>
      )}
      {departure?.type === "depart" && (
        <section aria-label={title}>
          <h3 className="font-heading text-lg font-semibold">{title}</h3>
          <DepartureMap shipId={shipId} />
          <RouteFacts route={departure.route} />
          <p className="mt-2 text-sm">
            End of this turn · x {travelNumber(departure.segment.end.x)}, y {travelNumber(departure.segment.end.y)} LY
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {accepted !== undefined ? (
              <Button
                variant="outline"
                disabled={disabled}
                onClick={() => {
                  mutation.cancel(accepted.order.id)
                }}
              >
                Cancel move
              </Button>
            ) : (
              draft !== undefined && (
                <>
                  <Button
                    disabled={disabled || !draft.affordable}
                    onClick={() => {
                      mutation.submit(draft.order)
                    }}
                  >
                    Submit move
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setAddress("")
                    }}
                  >
                    Discard draft
                  </Button>
                  {!draft.affordable && <span className="text-sm">Insufficient available credits.</span>}
                </>
              )
            )}
          </div>
        </section>
      )}
    </>
  )
}
