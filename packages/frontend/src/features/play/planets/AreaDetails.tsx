import type { BuildingView, KnownPlanetView } from "@api-types"
import type { ReactElement } from "react"
import type { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import type { CancelOrderAction } from "../actions/useCancelOrderAction.ts"
import type { SubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { BuildingTraitItems } from "./building-traits/BuildingTraitItems.tsx"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"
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
    return <BuildingDetails metalDensity={planet.metalDensity} building={building} actions={actions} />
  }
  const order = construction.builds.get(area)
  if (order !== undefined) {
    return <CommittedBuildDetails order={order} action={actions?.cancel} />
  }
  const { used, capacity } = construction
  return (
    <>
      {!construction.contents.has(area) && <p className="mt-1 text-sm text-muted-foreground">Empty area</p>}
      {actions !== undefined && used !== undefined && (
        <BuildStructureEditor
          key={String(canChangeOrders)}
          area={area}
          planetId={planet.id}
          full={used >= capacity}
          action={actions.submit}
        />
      )}
    </>
  )
}

function BuildingDetails({
  building,
  actions,
  metalDensity,
}: {
  metalDensity: number
  building: BuildingView
  actions: ConstructionActions | undefined
}): ReactElement {
  const presentation = BUILDING_PRESENTATION[building.type]
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <img src={presentation.art} alt="" className="size-16 shrink-0 object-contain" />
        <div className="min-w-0 flex-1 basis-32">
          <h3 className="font-heading text-lg font-semibold">{presentation.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{presentation.description}</p>
        </div>
      </div>
      <BuildingTraitItems metalDensity={metalDensity} actions={actions} buildingId={building.id} traits={BuildingTraits[building.type]} />
    </>
  )
}
