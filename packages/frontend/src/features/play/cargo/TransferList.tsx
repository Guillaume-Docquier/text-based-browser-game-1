import type { ResourceView } from "@api-types"
import { Tooltip } from "@base-ui/react/tooltip"
import { Result } from "@guillaume-docquier/tools-ts"
import { ArrowDownLeft, ArrowUpRight, TriangleAlert, X } from "lucide-react"
import { type ReactElement, useId } from "react"
import type { OrderOfType } from "shared/domain/orders/Order.ts"
import type { OrderType } from "shared/domain/orders/OrderType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { validateTransferCargoOrderCancellation } from "shared/game-rules/orders/cancellation-validators/validateTransferCargoOrderCancellation.ts"
import { Button } from "@/components/button.tsx"
import type { CancelOrderAction } from "../actions/useCancelOrderAction.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { RESOURCE_PRESENTATION, resourceQuantity } from "./resourcePresentation.tsx"
import { useInventories, type CargoInventory } from "./useCargo.ts"

export function TransferList({
  planetId,
  current,
  transfers,
  action,
}: {
  planetId: PlanetId
  current: InventoryRef
  transfers: Array<OrderOfType<typeof OrderType.TRANSFER_CARGO>>
  action: CancelOrderAction
}): ReactElement {
  const choices = useInventories(planetId)
  const outgoing = transfers.filter((order) => InventoryRef.equals(order.from, current))
  const incoming = transfers.filter((order) => InventoryRef.equals(order.to, current))
  return (
    <div className="text-sm">
      <h3 className="mb-1 font-heading text-base font-semibold">Transfers</h3>
      <ul>
        {[...outgoing, ...incoming].map((order) => (
          <TransferRow key={order.id} current={current} order={order} choices={choices} action={action} />
        ))}
      </ul>
      {action.error !== null && (
        <p role="alert" className="text-destructive">
          {action.error.message}
        </p>
      )}
    </div>
  )
}

function TransferRow({
  current,
  order,
  choices,
  action,
}: {
  current: InventoryRef
  order: OrderOfType<typeof OrderType.TRANSFER_CARGO>
  choices: CargoInventory[]
  action: CancelOrderAction
}): ReactElement | null {
  const { committedOrders = [], canChangeOrders } = usePlayGameContext()
  const description = useId()
  const from = choices.find((item) => InventoryRef.equals(item.ref, order.from))
  const to = choices.find((item) => InventoryRef.equals(item.ref, order.to))
  if (from === undefined || to === undefined) {
    return null
  }
  const sourceShip = from.entry === undefined ? undefined : { ...from.entry.ship, cargoCount: from.actual.length }
  const blocked = Result.isFailure(validateTransferCargoOrderCancellation(order, { sourceShip, committedOrders }))
  const { DirectionIcon, direction } = InventoryRef.equals(order.from, current)
    ? { DirectionIcon: ArrowUpRight, direction: `To ${to.name}` }
    : { DirectionIcon: ArrowDownLeft, direction: `From ${from.name}` }
  const ids = new Set(order.resourceIds)
  const resources = from.outgoing.filter((item) => ids.has(item.id))
  return (
    <li className="@container border-t py-1">
      <div className="flex items-center gap-2 @max-[13rem]:gap-0.5">
        <DirectionIcon aria-hidden className="size-5 shrink-0" strokeWidth={2.5} color={orderStyle.committed.color} />
        <span className="flex-1 truncate font-semibold">{direction}</span>
        {blocked && <CancellationWarning description={description} />}
        <Button
          variant="destructive"
          size="icon-sm"
          className="rounded-md border-red-500/25 text-red-400"
          aria-label={`Cancel transfer ${direction.toLowerCase()}, ${resourceQuantity(resources)}`}
          aria-describedby={blocked ? description : undefined}
          disabled={blocked || !canChangeOrders || action.isPending}
          onClick={() => {
            action.cancel(order.id)
          }}
        >
          <X />
        </Button>
      </div>
      <TransferResources resources={resources} />
    </li>
  )
}

function TransferResources({ resources }: { resources: readonly ResourceView[] }): ReactElement {
  return (
    <div className="mt-1 flex gap-px [contain:inline-size]">
      {resources.map((item) => {
        const { name, Icon } = RESOURCE_PRESENTATION[item.type]
        return (
          <span
            key={item.id}
            role="img"
            aria-label={name}
            className="grid aspect-square w-4.5 min-w-0 place-items-center rounded-[3px] bg-white/5 [&>svg]:w-full"
          >
            <Icon />
          </span>
        )
      })}
    </div>
  )
}

function CancellationWarning({ description }: { description: string }): ReactElement {
  const message = "Not enough cargo space to cancel."
  return (
    <Tooltip.Root>
      <span id={description} hidden>
        {message}
      </span>
      <Tooltip.Trigger
        aria-label="Why can't I cancel this transfer?"
        aria-describedby={description}
        delay={0}
        className="grid size-7 shrink-0 cursor-default place-items-center rounded-md text-yellow-300 focus-visible:ring-2"
      >
        <TriangleAlert aria-hidden className="size-4.5" />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-50">
          <Tooltip.Popup role="tooltip" className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
            {message}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
