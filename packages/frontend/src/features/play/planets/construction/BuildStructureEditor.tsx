import type { KnownPlanetView } from "@api-types"
import { type ReactElement, useState } from "react"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { calculateBuildStructureOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import type { SubmitOrderAction } from "../../actions/useSubmitOrderAction.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"
import { BuildingDetails } from "../BuildingDetails.tsx"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"
import { BuildOrderActions, BuildPicker } from "./BuildOrderControls.tsx"

const choices = Object.values(BuildingType).map((value) => ({ value, label: BUILDING_PRESENTATION[value].name }))

type EditorProps = {
  area: AreaNumber
  planet: KnownPlanetView
  full: boolean
  action: SubmitOrderAction
}

export function BuildStructureEditor({ area, planet, full, action }: EditorProps): ReactElement {
  const { canChangeOrders, worldView } = usePlayGameContext()
  const [selection, select] = useState<BuildStructureOrderDetails>()
  const canBuild = canChangeOrders && !full
  const details = canBuild ? selection : undefined
  const { gameId, turn, player } = worldView
  const cost = details === undefined ? undefined : calculateBuildStructureOrderCost({ ...details, gameId, turn, playerId: player.id })

  return (
    <div className="mt-4 space-y-4 border-t pt-4 text-sm">
      {full && (
        <Alert>
          <AlertDescription>You have used all construction capacity on this planet.</AlertDescription>
        </Alert>
      )}
      <BuildPicker
        label="Building"
        placeholder="Select a building"
        choices={choices}
        disabled={!canBuild || action.isPending}
        onSelect={(buildingType) => {
          select({ type: OrderType.BUILD_STRUCTURE, planetId: planet.id, area, buildingType })
        }}
      />
      {selection !== undefined && <BuildingDetails type={selection.buildingType} metalDensity={planet.metalDensity} />}
      <BuildOrderActions details={details} cost={cost} action={action} submitLabel="Submit construction" />
    </div>
  )
}
