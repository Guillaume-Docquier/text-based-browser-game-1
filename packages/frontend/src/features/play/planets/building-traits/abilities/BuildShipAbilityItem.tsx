import { type ReactElement, useState } from "react"
import type { BuildShipOrderDetails } from "shared/domain/orders/details/BuildShipOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { calculateBuildShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildShipOrderCost.ts"
import type { SubmitOrderAction } from "@/features/play/actions/useSubmitOrderAction.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { SHIP_PRESENTATION } from "@/features/play/ships/shipPresentation.ts"
import { ShipPreview } from "@/features/play/ships/ShipPreview.tsx"
import { BuildOrderActions, BuildPicker } from "../../construction/BuildOrderControls.tsx"
import { CommittedBuildDetails } from "../../construction/CommittedBuildDetails.tsx"
import type { OwnedBuilding } from "../BuildingTraitItems.tsx"

const choices = Object.values(ShipType).map((value) => ({ value, label: SHIP_PRESENTATION[value].name }))

export function BuildShipAbilityItem({ owned }: { owned: OwnedBuilding | undefined }): ReactElement {
  return (
    <div className="space-y-2">
      <h4 className="font-heading text-base font-semibold">Build ship</h4>
      {owned === undefined ? <ShipyardDescription /> : <ShipyardOrders {...owned} />}
    </div>
  )
}

function ShipyardDescription(): ReactElement {
  return <p className="text-muted-foreground">Each shipyard can build one ship per turn.</p>
}

function ShipyardOrders({ buildingId, actions }: OwnedBuilding): ReactElement {
  const { committedOrders, canChangeOrders } = usePlayGameContext()
  const order = committedOrders?.find((item) => item.type === OrderType.BUILD_SHIP && item.shipyardId === buildingId)
  if (order?.type === OrderType.BUILD_SHIP) {
    return (
      <CommittedBuildDetails order={order} action={actions?.cancel}>
        <ShipPreview type={order.shipType} />
      </CommittedBuildDetails>
    )
  }
  return actions === undefined ? (
    <ShipyardDescription />
  ) : (
    <BuildShipEditor key={String(canChangeOrders)} shipyardId={buildingId} action={actions.submit} />
  )
}

function BuildShipEditor({ shipyardId, action }: { shipyardId: BuildingId; action: SubmitOrderAction }): ReactElement {
  const { canChangeOrders, worldView } = usePlayGameContext()
  const [selection, select] = useState<BuildShipOrderDetails>()
  const details = canChangeOrders ? selection : undefined
  const { gameId, turn, player } = worldView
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
      {selection !== undefined && <ShipPreview type={selection.shipType} />}
      <BuildOrderActions details={details} cost={cost} action={action} submitLabel="Submit build order" />
    </>
  )
}
