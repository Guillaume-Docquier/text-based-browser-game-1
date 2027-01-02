import type { ReactElement, ReactNode } from "react"
import type { OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import type { CancelOrderAction } from "../../actions/useCancelOrderAction.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"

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
  const { canChangeOrders } = usePlayGameContext()
  return (
    <div className="mt-4 space-y-4 border-t pt-4 text-sm">
      {children}
      <dl className="flex flex-wrap justify-between gap-2">
        <dt>Committed cost</dt>
        <dd className="font-semibold tabular-nums">{order.cost} credits</dd>
      </dl>
      {action !== undefined && (
        <Button
          variant="outline"
          className="h-auto min-h-9 w-full whitespace-normal"
          disabled={!canChangeOrders || action.isPending}
          onClick={() => {
            action.cancel(order.id)
          }}
        >
          {order.type === OrderType.BUILD_SHIP ? "Cancel build order" : "Cancel construction"}
        </Button>
      )}
      {action !== undefined && action.error !== null && (
        <Alert variant="destructive">
          <AlertDescription>{action.error.message}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
