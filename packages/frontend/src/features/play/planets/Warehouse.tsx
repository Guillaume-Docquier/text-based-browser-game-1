import type { ReactElement } from "react"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { ResourceId } from "shared/domain/world/resources/ResourceId.ts"
import { ResourceType } from "shared/domain/world/resources/ResourceType.ts"
import type { InventoryPlan } from "shared/game-rules/resources/InventoryRules.ts"
import { ScrollArea } from "@/components/scroll-area.tsx"
import { CargoGrid } from "../cargo/CargoGrid.tsx"
import { TransferCargo } from "../cargo/TransferCargo.tsx"
import { TransferList } from "../cargo/TransferList.tsx"
import type { OrderActions } from "../ships/ShipOrders.tsx"
import type { SelectionControls } from "./usePlanetSelection.ts"

export const RESOURCE_NAMES: Record<ResourceType, string> = { [ResourceType.METAL]: "Metal" }

export function Warehouse({
  planetId,
  plan,
  actions: availableActions,
  owned,
  ...inspect
}: {
  planetId: PlanetId
  plan: InventoryPlan
  owned: boolean
  actions: OrderActions | undefined
} & SelectionControls<ResourceId>): ReactElement {
  const actions = owned ? availableActions : undefined
  const ref = InventoryRef.planet({ planetId })
  return (
    <section aria-label="Warehouse" className="flex min-h-0 min-w-0 flex-col gap-2 p-5 max-sm:p-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="font-heading text-lg font-semibold">Warehouse</h2>
        {actions !== undefined && (
          <div>
            <TransferCargo planetId={planetId} initial={ref} action={actions.submit} />
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1 gap-3 max-md:flex-col">
        <ScrollArea className="min-h-0 min-w-0 flex-1">
          <div className="pr-3">
            <CargoGrid warehouse plan={plan} inspect={inspect} />
          </div>
        </ScrollArea>
        {actions !== undefined && plan.transfers.length > 0 && (
          <ScrollArea className="min-h-0 min-w-0 flex-1 border-l pl-4">
            <div className="pr-3">
              <TransferList planetId={planetId} current={ref} transfers={plan.transfers} action={actions.cancel} />
            </div>
          </ScrollArea>
        )}
      </div>
      {actions !== undefined && actions.submit.error !== null && (
        <p role="alert" className="text-destructive">
          {actions.submit.error.message}
        </p>
      )}
    </section>
  )
}
