import type { ReactElement } from "react"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { SHIP_PRESENTATION } from "@/features/play/ships/shipPresentation.ts"
import type { ConstructionActions } from "../../AreaDetails.tsx"
import { BuildOrderEditor } from "../../construction/BuildOrderEditor.tsx"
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
        actions !== undefined && (
          <BuildOrderEditor
            key={String(canChangeOrders)}
            label="Ship type"
            placeholder="Select a ship type"
            submitLabel="Submit build order"
            choices={choices}
            makeOrder={(shipType) => ({ type: OrderType.BUILD_SHIP, shipyardId, shipType })}
            action={actions.submit}
          />
        )
      )}
    </div>
  )
}
