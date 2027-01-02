import type { KnownPlanetView } from "@api-types"
import { type ReactElement, useState } from "react"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import type { SubmitOrderAction } from "../../actions/useSubmitOrderAction.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"
import { BuildingTraitItems } from "../building-traits/BuildingTraitItems.tsx"
import { BuildingHeader } from "../BuildingDetails.tsx"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"
import { BuildOrderActions } from "./BuildOrderControls.tsx"
import { BuildPicker } from "./BuildPicker.tsx"

const choices = Object.values(BuildingType).map((value) => ({
  value,
  label: BUILDING_PRESENTATION[value].name,
  cost: BuildingTraits[value].cost,
}))

type EditorProps = {
  area: AreaNumber
  planet: KnownPlanetView
  full: boolean
  action: SubmitOrderAction
}

export function BuildStructureEditor({ area, planet, full, action }: EditorProps): ReactElement {
  const { canChangeOrders, isCurrentPlayerReady } = usePlayGameContext()
  const [selection, select] = useState<BuildStructureOrderDetails>()
  const selected = selection?.buildingType
  const canBuild = canChangeOrders && !full

  return (
    <>
      {isCurrentPlayerReady && <p className="text-muted-foreground">Cancel lock in to change orders.</p>}
      {full && (
        <Alert>
          <AlertDescription>You have used all construction capacity on this planet.</AlertDescription>
        </Alert>
      )}
      <BuildPicker<BuildingType>
        label="Building"
        placeholder="Select a building"
        choices={choices}
        renderIcon={(type) => <img src={BUILDING_PRESENTATION[type].art} alt="" className="size-8 object-contain" />}
        selected={selected}
        disabled={!canBuild || action.isPending}
        onSelect={(buildingType) => {
          select({ type: OrderType.BUILD_STRUCTURE, planetId: planet.id, area, buildingType })
        }}
      >
        <BuildingHeader type={selected} selectable />
      </BuildPicker>
      {selection !== undefined && (
        <>
          <BuildingTraitItems traits={BuildingTraits[selection.buildingType]} metalDensity={planet.metalDensity} owned={undefined} />
          {canBuild && <BuildOrderActions details={selection} action={action} />}
        </>
      )}
    </>
  )
}
