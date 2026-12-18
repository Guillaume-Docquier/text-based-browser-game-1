import type { Ship } from "@api-types"
import { type ReactElement, useState } from "react"
import type { MoveShipOrderDetails } from "shared/domain/orders/details/MoveShipOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Credits } from "shared/domain/players/Credits.ts"
import { calculateMoveShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateMoveShipOrderCost.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { Button } from "@/components/button.tsx"
import { SearchSelect } from "@/components/search-select.tsx"
import type { SubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { usePreviewOrder } from "../orders/OrderDraftContext.tsx"
import { useCreditBalance } from "../orders/useCreditBalance.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import type { Destination } from "./destinations.ts"

function useMovePreview(ship: Ship): {
  move: MoveShipOrderDetails | undefined
  destination: Destination | undefined
  cost: Credits | undefined
  affordable: boolean | undefined
  choose: (option: Destination | undefined) => void
} {
  const balance = useCreditBalance()
  const [selection, setSelection] = useState<{ destination: Destination; move: MoveShipOrderDetails }>()
  const destination = selection?.destination
  const move = selection?.move
  function choose(option: Destination | undefined): void {
    setSelection(
      option === undefined
        ? undefined
        : { destination: option, move: { type: OrderType.MOVE_SHIP, shipId: ship.id, destination: option.ref } },
    )
  }
  const cost = destination === undefined ? undefined : calculateMoveShipOrderCost(ship, destination.body)
  const affordable = cost === undefined ? undefined : balance?.canAfford(cost)
  usePreviewOrder(move, cost)
  return { move, destination, cost, affordable, choose }
}

export function MoveEditor({ ship, options, action }: { ship: Ship; options: Destination[]; action: SubmitOrderAction }): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const { move, destination, cost, affordable, choose } = useMovePreview(ship)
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
  ship: Ship
  destination: Destination | undefined
  cost: Credits | undefined
}): ReactElement {
  const distance = destination === undefined ? undefined : Math.hypot(destination.body.x - ship.x, destination.body.y - ship.y)
  const turns = distance === undefined ? undefined : ShipRules.tripTurns({ distance, speed: ShipRules.shipSpeed(ship) })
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
          <dd className="text-right font-medium wrap-anywhere tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
