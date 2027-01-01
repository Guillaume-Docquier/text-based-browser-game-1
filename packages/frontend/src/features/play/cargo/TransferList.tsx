import { Result } from "@guillaume-docquier/tools-ts"
import { ArrowDownLeft, ArrowUpRight, X } from "lucide-react"
import { type ReactElement, useId } from "react"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { validateTransferCargoOrderCancellation } from "shared/game-rules/orders/cancellation-validators/validateTransferCargoOrderCancellation.ts"
import type { TransferOrder } from "shared/game-rules/resources/InventoryRules.ts"
import { Button } from "@/components/button.tsx"
import type { CancelOrderAction } from "../actions/useCancelOrderAction.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { resourceQuantity } from "./resourcePresentation.tsx"
import { useInventories, type CargoInventory } from "./useCargo.ts"

export function TransferList({
  planetId,
  current,
  transfers,
  action,
}: {
  planetId: PlanetId
  current: InventoryRef
  transfers: TransferOrder[]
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
  order: TransferOrder
  choices: CargoInventory[]
  action: CancelOrderAction
}): ReactElement | null {
  const { worldView, committedOrders = [], canChangeOrders } = usePlayGameContext()
  const description = useId()
  const from = choices.find((item) => InventoryRef.equals(item.ref, order.from))
  const to = choices.find((item) => InventoryRef.equals(item.ref, order.to))
  if (from === undefined || to === undefined) {
    return null
  }
  const outgoing = InventoryRef.equals(order.from, current)
  const blocked = Result.isFailure(
    validateTransferCargoOrderCancellation(order, { sourceCapacity: from.capacity, inventory: worldView.inventory, committedOrders }),
  )
  const DirectionIcon = outgoing ? ArrowUpRight : ArrowDownLeft
  const direction = outgoing ? `To ${to.name}` : `From ${from.name}`
  const ids = new Set(order.resourceIds)
  const quantity = resourceQuantity(from.plan.outgoing.filter((item) => ids.has(item.id)))
  return (
    <li className="border-t py-1.5">
      <div className="flex items-center gap-2">
        <DirectionIcon aria-hidden className="size-5 shrink-0" strokeWidth={2.5} color={orderStyle.committed.color} />
        <span className="flex-1 font-semibold">{direction}</span>
        <span className="text-muted-foreground">{quantity}</span>
        <Button
          variant="destructive"
          size="icon-sm"
          className="rounded-md border-red-500/25 text-red-400"
          aria-label={`Cancel transfer ${direction.toLowerCase()}, ${quantity}`}
          aria-describedby={blocked ? description : undefined}
          disabled={blocked || !canChangeOrders || action.isPending}
          onClick={() => {
            action.cancel(order.id)
          }}
        >
          <X />
        </Button>
      </div>
      {blocked && (
        <p id={description} className="mt-1 text-xs text-yellow-200">
          Not enough cargo space to cancel.
        </p>
      )}
    </li>
  )
}
