import type { StationedShipView } from "@api-types"
import { type ReactElement, useState } from "react"
import type { MoveShipOrderDetails } from "shared/domain/orders/details/MoveShipOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Credits } from "shared/domain/players/Credits.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { calculateMoveShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateMoveShipOrderCost.ts"
import { Button } from "@/components/button.tsx"
import { SearchSelect } from "@/components/search-select.tsx"
import type { SubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { useCargo, travelTurns } from "../cargo/useCargo.ts"
import { usePreviewOrder } from "../orders/OrderPreviewContext.tsx"
import { orderStyle } from "../orders/orderStyle.ts"
import { useCreditBalance } from "../orders/useCreditBalance.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import type { Destination } from "./destinations.ts"

function useMovePreview(
  ship: StationedShipView,
  options: Destination[],
): {
  move: MoveShipOrderDetails | undefined
  destination: Destination | undefined
  cost: Credits | undefined
  affordable: boolean | undefined
  choose: (option: Destination | undefined) => void
} {
  const balance = useCreditBalance()
  const [move, setMove] = useState<MoveShipOrderDetails>()
  const destination = move === undefined ? undefined : options.find((option) => option.id === BodyRef.id(move.destination))
  function choose(option: Destination | undefined): void {
    setMove(option === undefined ? undefined : { type: OrderType.MOVE_SHIP, shipId: ship.id, destination: option.ref })
  }
  const cost = destination === undefined ? undefined : calculateMoveShipOrderCost(ship, destination.body)
  const affordable = cost === undefined ? undefined : balance?.canAfford(cost)
  usePreviewOrder(move, cost)
  return { move, destination, cost, affordable, choose }
}

export function MoveEditor({
  ship,
  options,
  action,
}: {
  ship: StationedShipView
  options: Destination[]
  action: SubmitOrderAction
}): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const { move, destination, cost, affordable, choose } = useMovePreview(ship, options)
  const disabled = !canChangeOrders || action.isPending
  return (
    <div className="space-y-2 px-2.5 pb-2.5">
      <div className="space-y-1">
        <span>Destination</span>
        <SearchSelect
          label="Destination"
          maxHeight="9rem"
          minimumOptions={1}
          placeholder="Name or coordinates"
          options={options}
          value={destination?.id}
          disabled={disabled}
          onSearchChange={(query) => {
            choose(options.find((option) => option.coordinates === query.trim()))
          }}
          onValueChange={(id) => {
            choose(options.find((option) => option.id === id))
          }}
        />
      </div>
      <TripFacts ship={ship} destination={destination} cost={cost} />
      <Button
        className="w-full"
        disabled={disabled || affordable !== true}
        onClick={() => {
          if (move !== undefined) {
            action.submit(move)
          }
        }}
      >
        Submit move
      </Button>
      {affordable === false && (
        <p role="alert" className="text-destructive">
          Not enough available credits.
        </p>
      )}
    </div>
  )
}

export function TripFacts({
  ship,
  destination,
  cost,
}: {
  ship: StationedShipView
  destination: Destination | undefined
  cost: Credits | undefined
}): ReactElement {
  const distance = destination === undefined ? undefined : Math.hypot(destination.body.x - ship.x, destination.body.y - ship.y)
  const cargo = useCargo(ship)
  const turns = travelTurns(ship, destination, cargo.projected)
  const changed = turns !== travelTurns(ship, destination, cargo.actual)
  const rows = [
    ["Distance", `${distance?.toFixed(2) ?? "—"} LY`],
    ["Travel time", `${turns ?? "—"} ${turns === 1 ? "turn" : "turns"}`],
    ["Cost", `${cost ?? "—"} ${cost === 1 ? "credit" : "credits"}`],
  ]
  return (
    <dl className="divide-y">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-2 py-1.5 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-muted-foreground">{label}</dt>
          <dd
            style={{ color: label === "Travel time" && changed ? orderStyle.committed.color : undefined }}
            className="text-right font-medium wrap-anywhere tabular-nums"
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
