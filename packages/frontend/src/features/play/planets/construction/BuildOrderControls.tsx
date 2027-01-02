import { Hammer } from "lucide-react"
import type { ReactElement } from "react"
import type { BuildShipOrderDetails } from "shared/domain/orders/details/BuildShipOrderDetails.ts"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { calculateBuildShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildShipOrderCost.ts"
import { calculateBuildStructureOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import type { SubmitOrderAction } from "../../actions/useSubmitOrderAction.ts"
import { usePreviewOrder } from "../../orders/OrderPreviewContext.tsx"
import { useCreditBalance } from "../../orders/useCreditBalance.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"

export function BuildOrderActions({
  details,
  action,
}: {
  details: BuildStructureOrderDetails | BuildShipOrderDetails
  action: SubmitOrderAction
}): ReactElement {
  const {
    worldView: { gameId, turn, player },
  } = usePlayGameContext()
  const draft = { ...details, gameId, turn, playerId: player.id }
  const cost = draft.type === OrderType.BUILD_STRUCTURE ? calculateBuildStructureOrderCost(draft) : calculateBuildShipOrderCost(draft)
  const affordable = useCreditBalance()?.canAfford(cost)
  usePreviewOrder(details, affordable === true ? cost : undefined)
  return (
    <>
      {details.type === OrderType.BUILD_SHIP && (
        <dl className="flex flex-wrap justify-between gap-2">
          <dt>Cost</dt>
          <dd className="font-semibold tabular-nums">{cost} credits</dd>
        </dl>
      )}
      {affordable === false && (
        <Alert variant="destructive">
          <AlertDescription>Not enough available credits.</AlertDescription>
        </Alert>
      )}
      <Button
        type="button"
        className="h-auto min-h-9 w-full whitespace-normal"
        disabled={affordable !== true || action.isPending}
        onClick={() => {
          action.submit(details)
        }}
      >
        {details.type === OrderType.BUILD_STRUCTURE ? (
          <>
            <Hammer aria-hidden />
            Build {BUILDING_PRESENTATION[details.buildingType].name.toLowerCase()}
            <span className="ml-1 border-l border-current/35 pl-3 leading-4 font-semibold tabular-nums">${cost}</span>
          </>
        ) : (
          "Submit build order"
        )}
      </Button>
      {action.error !== null && (
        <Alert variant="destructive">
          <AlertDescription>{action.error.message}</AlertDescription>
        </Alert>
      )}
    </>
  )
}
