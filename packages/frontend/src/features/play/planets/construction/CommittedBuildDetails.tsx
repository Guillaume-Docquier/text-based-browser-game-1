import type { ReactElement, ReactNode } from "react"
import type { OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import type { CancelOrderAction } from "../../actions/useCancelOrderAction.ts"
import { CancelOrderButton } from "../../orders/CancelOrderButton.tsx"

type BuildOrder = OrderOfType<typeof OrderType.BUILD_STRUCTURE | typeof OrderType.BUILD_SHIP>

export function CommittedBuildDetails({
  order,
  action,
  children,
}: {
  children: ReactNode
  order: BuildOrder
  action: CancelOrderAction | undefined
}): ReactElement {
  return (
    <div className="mt-4 space-y-4 border-t pt-4 text-sm">
      {children}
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
