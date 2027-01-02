import type { ReactElement } from "react"
import type { OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import type { CancelOrderAction } from "../../actions/useCancelOrderAction.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"
import { SHIP_PRESENTATION } from "../../ships/shipPresentation.ts"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"

type BuildOrder = OrderOfType<typeof OrderType.BUILD_STRUCTURE | typeof OrderType.BUILD_SHIP>

function buildPresentation(order: BuildOrder): { name: string; visual: ReactElement; cancelLabel: string } {
  switch (order.type) {
    case OrderType.BUILD_SHIP: {
      const { name, Icon } = SHIP_PRESENTATION[order.shipType]
      return { name, visual: <Icon aria-hidden="true" />, cancelLabel: "Cancel build order" }
    }
    case OrderType.BUILD_STRUCTURE: {
      const { name, art } = BUILDING_PRESENTATION[order.buildingType]
      return { name, visual: <img className="size-12 object-contain" src={art} alt="" />, cancelLabel: "Cancel construction" }
    }
  }
}

export function CommittedBuildDetails({ order, action }: { order: BuildOrder; action: CancelOrderAction | undefined }): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const { name, visual, cancelLabel } = buildPresentation(order)
  return (
    <div className="mt-4 space-y-4 border-t pt-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        {visual}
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
          {cancelLabel}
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
