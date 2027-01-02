import type { StationedShipView } from "@api-types"
import { ArrowRight, Flag, type LucideIcon } from "lucide-react"
import { type ReactElement, type ReactNode, useState } from "react"
import type { ClaimPlanetOrderDetails } from "shared/domain/orders/details/ClaimPlanetOrderDetails.ts"
import type { Order } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Credits } from "shared/domain/players/Credits.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { AbilityType } from "shared/domain/world/ships/abilities/AbilityType.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { Button } from "@/components/button.tsx"
import type { CancelOrderAction } from "../actions/useCancelOrderAction.ts"
import type { SubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { CancelOrderButton } from "../orders/CancelOrderButton.tsx"
import { usePreviewOrder } from "../orders/OrderPreviewContext.tsx"
import { orderStyle } from "../orders/orderStyle.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { destinations, knownPlanet, type Destination } from "./destinations.ts"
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
      <OrderSummary title="Move order" Icon={ArrowRight} cancelLabel="Cancel move" order={departure.order} action={cancel}>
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
      <OrderSummary title="Claim order" Icon={Flag} cancelLabel="Cancel claim" order={claim.order} action={cancel}>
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
  if (!BodyRef.isPlanet(ship.navigation.at)) {
    return false
  }
  return knownPlanet(bodies.get(ship.navigation.at.planetId))?.ownerPlayerId === null
}

function moveOptions(ship: StationedShipView, bodies: ReadonlyMap<string, Destination>): Destination[] | undefined {
  if (!ShipRules.hasAbility(ship, AbilityType.MOVE)) {
    return undefined
  }
  const stationId = BodyRef.id(ship.navigation.at)
  return Array.from(bodies.values()).filter((body) => body.id !== stationId)
}

type ShipAction = typeof OrderType.MOVE_SHIP | typeof OrderType.CLAIM_PLANET

function ActionPicker({ ship, action }: { ship: StationedShipView; action: SubmitOrderAction }): ReactElement | null {
  const { worldView, canChangeOrders } = usePlayGameContext()
  const [selected, select] = useState<ShipAction>()
  const bodies = destinations(worldView.galaxy)
  const hasClaim = ShipRules.hasAbility(ship, AbilityType.CLAIM_PLANET)
  const canClaim = canClaimStation(ship, bodies)
  const options = moveOptions(ship, bodies)
  if (options === undefined && !hasClaim) {
    return null
  }

  return (
    <fieldset disabled={!canChangeOrders || action.isPending} className="min-w-0 space-y-2">
      <ActionButtons hasClaim={hasClaim} canClaim={canClaim} hasMove={options !== undefined} selected={selected} select={select} />
      {canClaim && selected === OrderType.CLAIM_PLANET && <ClaimEditor shipId={ship.id} action={action} />}
      {options !== undefined && selected === OrderType.MOVE_SHIP && <MoveEditor ship={ship} options={options} action={action} />}
      <OrderError error={action.error} />
    </fieldset>
  )
}

function ActionButtons({
  hasClaim,
  canClaim,
  hasMove,
  selected,
  select,
}: {
  hasClaim: boolean
  canClaim: boolean
  hasMove: boolean
  selected: ShipAction | undefined
  select: (action: ShipAction | undefined) => void
}): ReactElement {
  return (
    <div className="flex gap-2">
      {hasClaim && (
        <Button
          type="button"
          variant="secondary"
          className="flex-1 border border-border px-2 aria-expanded:ring-1 aria-expanded:ring-sky-300"
          disabled={!canClaim}
          aria-expanded={selected === OrderType.CLAIM_PLANET}
          onClick={() => {
            select(selected === OrderType.CLAIM_PLANET ? undefined : OrderType.CLAIM_PLANET)
          }}
        >
          <Flag aria-hidden />
          Claim planet
        </Button>
      )}
      {hasMove && (
        <Button
          type="button"
          className="flex-1 px-2 aria-expanded:ring-1 aria-expanded:ring-sky-300"
          aria-expanded={selected === OrderType.MOVE_SHIP}
          onClick={() => {
            select(selected === OrderType.MOVE_SHIP ? undefined : OrderType.MOVE_SHIP)
          }}
        >
          <ArrowRight aria-hidden /> Move
        </Button>
      )}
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
  order,
  action,
  children,
}: {
  title: string
  Icon: LucideIcon
  cancelLabel: string
  order: Order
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
      {action !== undefined && (
        <>
          <CancelOrderButton action={action} order={order}>
            {cancelLabel}
          </CancelOrderButton>
          <OrderError error={action.error} />
        </>
      )}
    </div>
  )
}
