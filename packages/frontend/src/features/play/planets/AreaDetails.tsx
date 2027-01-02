import type { BuildingView, KnownPlanetView } from "@api-types"
import type { ReactElement } from "react"
import type { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import type { CancelOrderAction } from "../actions/useCancelOrderAction.ts"
import type { SubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { BuildingDetails } from "./BuildingDetails.tsx"
import { BuildStructureEditor } from "./construction/BuildStructureEditor.tsx"
import { CommittedBuildDetails } from "./construction/CommittedBuildDetails.tsx"
import type { Construction } from "./construction/usePlanetConstruction.ts"

export type ConstructionActions = { submit: SubmitOrderAction; cancel: CancelOrderAction }

type AreaDetailsProps = {
  planet: KnownPlanetView
  buildings: readonly BuildingView[]
  area: AreaNumber
  construction: Construction
  actions: ConstructionActions | undefined
}

export function AreaDetails({ planet, buildings, area, construction, actions }: AreaDetailsProps): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const building = buildings.find((item) => item.area === area)
  if (building !== undefined) {
    return (
      <BuildingDetails
        metalDensity={planet.metalDensity}
        type={building.type}
        owned={construction.ownsPlanet ? { buildingId: building.id, actions } : undefined}
      />
    )
  }
  const order = construction.builds.get(area)
  if (order !== undefined) {
    return (
      <CommittedBuildDetails order={order} action={actions?.cancel}>
        <BuildingDetails type={order.buildingType} metalDensity={planet.metalDensity} />
      </CommittedBuildDetails>
    )
  }
  const { used, capacity } = construction
  return (
    <>
      {!construction.contents.has(area) && <p className="mt-1 text-sm text-muted-foreground">Empty area</p>}
      {actions !== undefined && used !== undefined && (
        <BuildStructureEditor key={String(canChangeOrders)} area={area} planet={planet} full={used >= capacity} action={actions.submit} />
      )}
    </>
  )
}
