import type { Ship } from "@api-types"
import { type ReactElement, useState } from "react"
import type { MoveShipOrderDetails } from "shared/domain/orders/details/MoveShipOrderDetails.ts"
import type { OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Credits } from "shared/domain/players/Credits.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { calculateMoveShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateMoveShipOrderCost.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { ShipAbility, ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { Button } from "@/components/button.tsx"
import { SearchSelect } from "@/components/search-select.tsx"
import type { CancelOrderAction } from "../actions/useCancelOrderAction.ts"
import type { SubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { usePreviewOrder } from "../orders/OrderDraftContext.tsx"
import { useCreditBalance } from "../orders/useCreditBalance.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { destinations, type Destination } from "./destinations.ts"
import type { StationedShip } from "./stationedShips.ts"

export type OrderActions = { submit: SubmitOrderAction; cancel: CancelOrderAction }
type MoveOrder = OrderOfType<typeof OrderType.MOVE_SHIP>

export function MoveShip({
  entry,
  actions,
  canStart,
}: {
  entry: StationedShip
  actions: OrderActions
  canStart: boolean
}): ReactElement | null {
  const { playerView, committedOrders, canChangeOrders } = usePlayGameContext()
  const { ship, departure } = entry
  if (departure?.state === "committed") {
    return <MoveSummary ship={ship} destination={departure.destination} order={departure.order} action={actions.cancel} />
  }
  if (!canStart || ship.navigation.type !== NavigationStateType.STATIONED || !ShipTraits[ship.type].abilities.includes(ShipAbility.MOVE)) {
    return null
  }
  if (committedOrders === undefined || committedOrders.some((item) => "shipId" in item && item.shipId === ship.id)) {
    return null
  }
  const bodies = destinations(playerView.galaxy)
  const station = BodyRef.id(ship.navigation.at)
  const options = Array.from(bodies.values()).filter((body) => body.id !== station)
  return <MoveEditor key={`${ship.id}/${playerView.turn}/${canChangeOrders}`} ship={ship} options={options} action={actions.submit} />
}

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

function MoveEditor({ ship, options, action }: { ship: Ship; options: Destination[]; action: SubmitOrderAction }): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const { move, destination, cost, affordable, choose } = useMovePreview(ship)
  const disabled = !canChangeOrders || action.isPending
  return (
    <div className="mt-3 space-y-3 border-t pt-3 text-sm">
      <h3 className="font-heading text-lg font-semibold">Move</h3>
      <div className="space-y-1">
        <span>Destination</span>
        <SearchSelect
          label="Destination"
          maxHeight="9rem"
          minimumOptions={1}
          placeholder="Search by name or coordinates"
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
      {destination !== undefined && cost !== undefined && <TripFacts ship={ship} destination={destination} cost={cost} />}
      {affordable === false && (
        <p role="alert" className="text-destructive">
          Not enough available credits.
        </p>
      )}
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
      {action.error !== null && <p role="alert">{action.error.message}</p>}
    </div>
  )
}

function MoveSummary({
  ship,
  order,
  destination,
  action,
}: {
  ship: Ship
  order: MoveOrder
  destination: Destination
  action: CancelOrderAction
}): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  return (
    <div className="mt-3 space-y-3 border-t pt-3 text-sm">
      <h3 className="font-heading text-lg font-semibold">Move order</h3>
      <TripFacts ship={ship} destination={destination} cost={order.cost} showDestination />
      <Button
        variant="outline"
        className="w-full"
        disabled={!canChangeOrders || action.isPending}
        onClick={() => {
          action.cancel(order.id)
        }}
      >
        Cancel move
      </Button>
      {action.error !== null && <p role="alert">{action.error.message}</p>}
    </div>
  )
}

function TripFacts({
  ship,
  destination,
  cost,
  showDestination = false,
}: {
  ship: Ship
  destination: Destination
  cost: Credits
  showDestination?: boolean
}): ReactElement {
  const distance = Math.hypot(destination.body.x - ship.x, destination.body.y - ship.y)
  const turns = ShipRules.tripTurns({ distance, speed: ShipRules.shipSpeed(ship) })
  const rows = [
    ...(showDestination ? [["Destination", destination.label]] : []),
    ["Distance", `${distance.toFixed(2)} LY`],
    ["Travel time", `${turns} ${turns === 1 ? "turn" : "turns"}`],
    ["Cost", `${cost} ${cost === 1 ? "credit" : "credits"}`],
  ]
  return (
    <dl className="divide-y">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-2 py-2">
          <dt className="shrink-0 text-muted-foreground">{label}</dt>
          <dd className="text-right font-medium wrap-anywhere tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
