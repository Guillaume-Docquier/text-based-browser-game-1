import { Rocket } from "lucide-react"
import { type ReactElement, useState } from "react"
import type { BuildShipOrderDetails } from "shared/domain/orders/details/BuildShipOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/select.tsx"
import type { SubmitOrderAction } from "@/features/play/actions/useSubmitOrderAction.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { SHIP_PRESENTATION } from "@/features/play/ships/shipPresentation.ts"
import { ShipPreview } from "@/features/play/ships/ShipPreview.tsx"
import { BuildOrderActions } from "../../construction/BuildOrderControls.tsx"
import { CommittedBuildDetails } from "../../construction/CommittedBuildDetails.tsx"
import type { OwnedBuilding } from "../BuildingTraitItems.tsx"
import { TraitRow } from "../TraitRow.tsx"

const choices = Object.values(ShipType).map((value) => ({ value, label: SHIP_PRESENTATION[value].name }))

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
        <ShipPreview type={order.shipType} />
      </CommittedBuildDetails>
    )
  }
  return actions === undefined ? null : <BuildShipEditor key={String(canChangeOrders)} shipyardId={buildingId} action={actions.submit} />
}

function BuildShipEditor({ shipyardId, action }: { shipyardId: BuildingId; action: SubmitOrderAction }): ReactElement {
  const { canChangeOrders, isCurrentPlayerReady } = usePlayGameContext()
  const [selection, select] = useState<BuildShipOrderDetails>()

  return (
    <>
      {isCurrentPlayerReady && <p className="text-muted-foreground">Cancel lock in to change orders.</p>}
      <Select<ShipType>
        items={choices}
        disabled={!canChangeOrders || action.isPending}
        onValueChange={(shipType) => {
          if (shipType !== null) {
            select({ type: OrderType.BUILD_SHIP, shipyardId, shipType })
          }
        }}
      >
        <SelectTrigger aria-label="Ship type" className="w-full border-border bg-muted px-4 data-placeholder:text-foreground">
          <SelectValue placeholder="Select a ship" />
        </SelectTrigger>
        <SelectContent>
          {choices.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selection !== undefined && <ShipPreview type={selection.shipType} />}
      {canChangeOrders && selection !== undefined && <BuildOrderActions details={selection} action={action} />}
    </>
  )
}
