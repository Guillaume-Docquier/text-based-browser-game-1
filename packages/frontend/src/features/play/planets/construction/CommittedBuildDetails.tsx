import type { ReactElement } from "react"
import type { OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import type { CancelOrderAction } from "../../actions/useCancelOrderAction.ts"
import { CancelOrderButton } from "../../orders/CancelOrderButton.tsx"
import { SHIP_PRESENTATION } from "../../ships/shipPresentation.ts"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"

export function CommittedBuildDetails({
  order,
  action,
}: {
  order: OrderOfType<typeof OrderType.BUILD_STRUCTURE | typeof OrderType.BUILD_SHIP>
  action: CancelOrderAction | undefined
}): ReactElement {
  const presentation = order.type === OrderType.BUILD_SHIP ? SHIP_PRESENTATION[order.shipType] : BUILDING_PRESENTATION[order.buildingType]
  return (
    <div className="mt-4 space-y-4 border-t pt-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        {"art" in presentation ? (
          <img className="size-12 object-contain" src={presentation.art} alt="" />
        ) : (
          <presentation.Icon aria-hidden="true" />
        )}
        <h3 className="font-heading text-lg font-semibold">{presentation.name}</h3>
      </div>
      <dl className="flex flex-wrap justify-between gap-2">
        <dt>Committed cost</dt>
        <dd className="font-semibold tabular-nums">{order.cost} credits</dd>
      </dl>
      {action !== undefined && (
        <CancelOrderButton order={order} action={action}>
          {order.type === OrderType.BUILD_SHIP ? "Cancel build order" : "Cancel construction"}
        </CancelOrderButton>
      )}
      {action !== undefined && action.error !== null && (
        <Alert variant="destructive">
          <AlertDescription>{action.error.message}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
