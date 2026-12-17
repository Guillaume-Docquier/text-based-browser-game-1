import { type ReactElement, useState } from "react"
import type { BuildShipOrderDetails } from "shared/domain/orders/details/BuildShipOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { calculateBuildShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildShipOrderCost.ts"
import type { SubmitOrderAction } from "@/features/play/actions/useSubmitOrderAction.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { SHIP_PRESENTATION } from "@/features/play/ships/shipPresentation.ts"
import type { ConstructionActions } from "../../AreaDetails.tsx"
import { BuildOrderActions, BuildPicker } from "../../construction/BuildOrderControls.tsx"
import { CommittedBuildDetails } from "../../construction/CommittedBuildDetails.tsx"

const choices = Object.values(ShipType).map((value) => ({ value, label: SHIP_PRESENTATION[value].name }))

export function BuildShipAbilityItem({
  shipyardId,
  actions,
}: {
  shipyardId: BuildingId
  actions: ConstructionActions | undefined
}): ReactElement {
  const { committedOrders, canChangeOrders } = usePlayGameContext()
  const order = committedOrders?.find((item) => item.type === OrderType.BUILD_SHIP && item.shipyardId === shipyardId)
  return (
    <div className="space-y-4">
      <h4 className="font-heading text-base font-semibold">Build ship</h4>
      {order?.type === OrderType.BUILD_SHIP ? (
        <CommittedBuildDetails order={order} action={actions?.cancel} />
      ) : (
        actions !== undefined && <BuildShipEditor key={String(canChangeOrders)} shipyardId={shipyardId} action={actions.submit} />
      )}
    </div>
  )
}

function BuildShipEditor({ shipyardId, action }: { shipyardId: BuildingId; action: SubmitOrderAction }): ReactElement {
  const { canChangeOrders, playerView } = usePlayGameContext()
  const [selection, select] = useState<BuildShipOrderDetails>()
  const details = canChangeOrders ? selection : undefined
  const { gameId, turn, player } = playerView
  const cost = details === undefined ? undefined : calculateBuildShipOrderCost({ ...details, gameId, turn, playerId: player.id })

  return (
    <>
      <BuildPicker
        label="Ship type"
        placeholder="Select a ship type"
        choices={choices}
        disabled={!canChangeOrders || action.isPending}
        onSelect={(shipType) => {
          select({ type: OrderType.BUILD_SHIP, shipyardId, shipType })
        }}
      />
      <BuildOrderActions details={details} cost={cost} action={action} submitLabel="Submit build order" />
    </>
  )
}
