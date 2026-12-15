import type { ReactElement } from "react"
import type { OrderOfType } from "shared/domain/orders/Order.ts"
import type { OrderType } from "shared/domain/orders/OrderType.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import type { CancelOrderAction } from "../../actions/useCancelOrderAction.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"

export function CommittedBuildDetails({
  order,
  action,
}: {
  order: OrderOfType<typeof OrderType.BUILD_STRUCTURE>
  action: CancelOrderAction | undefined
}): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const { name, art } = BUILDING_PRESENTATION[order.buildingType]
  return (
    <div className="mt-4 space-y-4 border-t pt-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <img className="size-12 object-contain" src={art} alt="" />
        <h3 className="font-heading text-lg font-semibold">{name}</h3>
      </div>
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
          Cancel construction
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
