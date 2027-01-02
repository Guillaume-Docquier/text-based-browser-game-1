import { Rocket } from "lucide-react"
import { type ReactElement, useState } from "react"
import type { BuildShipOrderDetails } from "shared/domain/orders/details/BuildShipOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import type { SubmitOrderAction } from "@/features/play/actions/useSubmitOrderAction.ts"
import { TraitRow } from "@/features/play/components/TraitRow.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { ShipMarker } from "@/features/play/ships/ShipMarker.tsx"
import { SHIP_PRESENTATION } from "@/features/play/ships/shipPresentation.ts"
import { ShipHeader, ShipStats } from "@/features/play/ships/ShipPreview.tsx"
import { PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"
import { BuildOrderActions } from "../../construction/BuildOrderControls.tsx"
import { BuildPicker } from "../../construction/BuildPicker.tsx"
import { CommittedBuildDetails } from "../../construction/CommittedBuildDetails.tsx"
import type { OwnedBuilding } from "../BuildingTraitItems.tsx"

const choices = Object.values(ShipType)
  .map((value) => ({ value, label: SHIP_PRESENTATION[value].name, cost: ShipTraits[value].cost }))
  .sort((a, b) => a.cost - b.cost)

export function BuildShipAbilityItem({ owned }: { owned: OwnedBuilding | undefined }): ReactElement {
  return (
    <div className="grid grid-cols-1 gap-2.5">
      <TraitRow icon={Rocket} label="Ship production" value="1 per turn" />
      {owned !== undefined && <ShipyardOrders {...owned} />}
    </div>
  )
}

function ShipyardOrders({ buildingId, actions }: OwnedBuilding): ReactElement | null {
  const { committedOrders, canChangeOrders } = usePlayGameContext()
  const order = committedOrders?.find((item) => item.type === OrderType.BUILD_SHIP && item.shipyardId === buildingId)
  if (order?.type === OrderType.BUILD_SHIP) {
    return (
      <CommittedBuildDetails order={order} action={actions?.cancel}>
        <ShipHeader type={order.shipType} />
        <ShipStats type={order.shipType} />
      </CommittedBuildDetails>
    )
  }
  return actions === undefined ? null : <BuildShipEditor key={String(canChangeOrders)} shipyardId={buildingId} action={actions.submit} />
}

function BuildShipEditor({ shipyardId, action }: { shipyardId: BuildingId; action: SubmitOrderAction }): ReactElement {
  const { worldView, canChangeOrders, isCurrentPlayerReady } = usePlayGameContext()
  const [selection, select] = useState<BuildShipOrderDetails>()

  return (
    <>
      {isCurrentPlayerReady && <p className="text-muted-foreground">Cancel lock in to change orders.</p>}
      <BuildPicker<ShipType>
        label="Ship type"
        placeholder="Select a ship"
        choices={choices}
        selected={selection?.shipType}
        renderIcon={(type) => <ShipMarker kind="ship" shipType={type} size={30} color={PLAYER_COLOR_HEX[worldView.player.color]} own />}
        disabled={!canChangeOrders || action.isPending}
        onSelect={(shipType) => {
          select({ type: OrderType.BUILD_SHIP, shipyardId, shipType })
        }}
      >
        {selection === undefined ? undefined : <ShipHeader type={selection.shipType} selectable />}
      </BuildPicker>
      {selection !== undefined && <ShipStats type={selection.shipType} />}
      {canChangeOrders && selection !== undefined && <BuildOrderActions details={selection} action={action} />}
    </>
  )
}
