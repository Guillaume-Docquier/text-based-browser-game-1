import type { StationedShipView } from "@api-types"
import { cn } from "cn"
import { ArrowRight, Flag, type LucideIcon } from "lucide-react"
import { type ReactElement, type ReactNode, useId, useState } from "react"
import type { ClaimPlanetOrderDetails } from "shared/domain/orders/details/ClaimPlanetOrderDetails.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Credits } from "shared/domain/players/Credits.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { AbilityType } from "shared/domain/world/ships/abilities/AbilityType.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { Button } from "@/components/button.tsx"
import type { CancelOrderAction } from "../actions/useCancelOrderAction.ts"
import type { SubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { usePreviewOrder } from "../orders/OrderDraftContext.tsx"
import { orderStyle } from "../orders/orderStyle.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { destinations, type Destination } from "./destinations.ts"
import { MoveEditor, TripFacts } from "./MoveShip.tsx"
import { ShipRoute, type MapNavigation } from "./ShipRoute.tsx"
import type { StationEntry } from "./stationedShips.ts"

export type OrderActions = { submit: SubmitOrderAction; cancel: CancelOrderAction }
const claimDescription = "Consume this colony ship to claim the planet."

export function ShipOrders({
  entry,
  actions,
  canStart,
  map,
}: {
  entry: StationEntry
  actions: OrderActions | undefined
  canStart: boolean
  map: MapNavigation | undefined
}): ReactElement | null {
  const { ship, departure, claim } = entry
  const cancel = actions?.cancel
  if (departure?.state === "committed") {
    return (
      <OrderSummary title="Move order" Icon={ArrowRight} cancelLabel="Cancel move" orderId={departure.order.id} action={cancel}>
        <div className="mb-2 border-b pb-2">
          {map === undefined ? (
            <>
              <p className="text-muted-foreground">Destination</p>
              <p className="mt-1 font-medium wrap-anywhere">{departure.destination.label}</p>
            </>
          ) : (
            <ShipRoute route={{ origin: entry.station, destination: departure.destination }} map={map} committed />
          )}
        </div>
        <TripFacts ship={ship} destination={departure.destination} cost={departure.order.cost} />
      </OrderSummary>
    )
  }
  if (claim?.state === "committed") {
    return (
      <OrderSummary title="Claim order" Icon={Flag} cancelLabel="Cancel claim" orderId={claim.order.id} action={cancel}>
        {claimDescription}
      </OrderSummary>
    )
  }
  return !canStart || actions === undefined ? null : <AvailableActions ship={ship} action={actions.submit} />
}

function AvailableActions({ ship, action }: { ship: StationedShipView; action: SubmitOrderAction }): ReactElement | null {
  const { worldView, committedOrders, canChangeOrders } = usePlayGameContext()
  if (committedOrders === undefined) {
    return null
  }
  return <ActionPicker key={`${ship.id}/${worldView.turn}/${canChangeOrders}`} ship={ship} action={action} />
}

function canClaimStation(ship: StationedShipView, bodies: ReadonlyMap<string, Destination>): boolean {
  if (!ShipRules.hasAbility(ship, AbilityType.CLAIM_PLANET) || !BodyRef.isPlanet(ship.navigation.at)) {
    return false
  }
  const station = bodies.get(ship.navigation.at.planetId)?.body
  return station !== undefined && "ownerPlayerId" in station && station.ownerPlayerId === null
}

function moveOptions(ship: StationedShipView, bodies: ReadonlyMap<string, Destination>): Destination[] | undefined {
  if (!ShipRules.hasAbility(ship, AbilityType.MOVE)) {
    return undefined
  }
  const stationId = BodyRef.id(ship.navigation.at)
  return Array.from(bodies.values()).filter((body) => body.id !== stationId)
}

function ActionPicker({ ship, action }: { ship: StationedShipView; action: SubmitOrderAction }): ReactElement | null {
  const { worldView, canChangeOrders } = usePlayGameContext()
  const group = useId()
  const [selected, select] = useState<typeof OrderType.MOVE_SHIP | typeof OrderType.CLAIM_PLANET>()
  const bodies = destinations(worldView.galaxy)
  const canClaim = canClaimStation(ship, bodies)
  const options = moveOptions(ship, bodies)
  if (options === undefined && !canClaim) {
    return null
  }

  return (
    <fieldset disabled={!canChangeOrders || action.isPending} className="min-w-0 space-y-2">
      <legend className="mb-2.5 font-heading text-base font-semibold">Action</legend>
      {options !== undefined && (
        <ActionChoice
          group={group}
          label="Move"
          Icon={ArrowRight}
          selected={selected === OrderType.MOVE_SHIP}
          onSelect={() => {
            select(OrderType.MOVE_SHIP)
          }}
        >
          <MoveEditor ship={ship} options={options} action={action} />
        </ActionChoice>
      )}
      {canClaim && (
        <ActionChoice
          group={group}
          label="Claim planet"
          Icon={Flag}
          selected={selected === OrderType.CLAIM_PLANET}
          onSelect={() => {
            select(OrderType.CLAIM_PLANET)
          }}
        >
          <ClaimEditor shipId={ship.id} action={action} />
        </ActionChoice>
      )}
      <OrderError error={action.error} />
    </fieldset>
  )
}

function ActionChoice({
  group,
  label,
  Icon,
  selected,
  onSelect,
  children,
}: {
  group: string
  label: string
  Icon: LucideIcon
  selected: boolean
  onSelect: () => void
  children: ReactNode
}): ReactElement {
  return (
    <div className={cn("rounded-md border border-input", selected && "border-sky-300/70 bg-sky-400/5")}>
      <label
        className={cn(
          "flex cursor-pointer items-center gap-2 p-2.5 font-semibold has-disabled:cursor-not-allowed has-disabled:opacity-50",
          selected && "text-sky-300",
        )}
      >
        <input
          type="radio"
          name={group}
          value={label}
          checked={selected}
          onChange={onSelect}
          className="size-4 cursor-pointer accent-sky-300 scheme-dark disabled:cursor-not-allowed"
        />
        {label}
        <Icon aria-hidden className="ml-auto size-4 text-muted-foreground" />
      </label>
      {selected && children}
    </div>
  )
}

function ClaimEditor({ shipId, action }: { shipId: ShipId; action: SubmitOrderAction }): ReactElement {
  const [draft] = useState<ClaimPlanetOrderDetails>({ type: OrderType.CLAIM_PLANET, shipId })
  usePreviewOrder(draft, Credits.create(0))
  return (
    <div className="space-y-2 px-2.5 pb-2.5">
      <p>{claimDescription}</p>
      <Button
        className="w-full"
        onClick={() => {
          action.submit(draft)
        }}
      >
        Submit claim
      </Button>
    </div>
  )
}

function OrderError({ error }: { error: SubmitOrderAction["error"] | CancelOrderAction["error"] }): ReactElement | null {
  return error === null ? null : (
    <p role="alert" className="text-destructive">
      {error.message}
    </p>
  )
}

function OrderSummary({
  title,
  Icon,
  cancelLabel,
  orderId,
  action,
  children,
}: {
  title: string
  Icon: LucideIcon
  cancelLabel: string
  orderId: OrderId
  action: CancelOrderAction | undefined
  children: ReactNode
}): ReactElement {
  return (
    <div className="space-y-4">
      <h3 className="flex items-center gap-1.5 font-heading text-base font-semibold">
        <Icon aria-hidden className="size-4" color={orderStyle.committed.color} />
        {title}
      </h3>
      <div className="border-l-2 pl-3" style={{ borderColor: orderStyle.committed.color }}>
        {children}
      </div>
      {action !== undefined && <CancelOrder action={action} orderId={orderId} cancelLabel={cancelLabel} />}
    </div>
  )
}

function CancelOrder({ action, orderId, cancelLabel }: { action: CancelOrderAction; orderId: OrderId; cancelLabel: string }): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  return (
    <>
      <Button
        variant="outline"
        className="w-full"
        disabled={!canChangeOrders || action.isPending}
        onClick={() => {
          action.cancel(orderId)
        }}
      >
        {cancelLabel}
      </Button>
      <OrderError error={action.error} />
    </>
  )
}
