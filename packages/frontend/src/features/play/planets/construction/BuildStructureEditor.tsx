import type { ReactElement } from "react"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import type { SubmitOrderAction } from "../../actions/useSubmitOrderAction.ts"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"
import { BuildOrderEditor } from "./BuildOrderEditor.tsx"

const choices = Object.values(BuildingType).map((value) => ({ value, label: BUILDING_PRESENTATION[value].name }))

type EditorProps = {
  area: AreaNumber
  planetId: PlanetId
  full: boolean
  action: SubmitOrderAction
}

export function BuildStructureEditor({ area, planetId, full, action }: EditorProps): ReactElement {
  return (
    <div className="mt-4 space-y-4 border-t pt-4 text-sm">
      {full && (
        <Alert>
          <AlertDescription>You have used all construction capacity on this planet.</AlertDescription>
        </Alert>
      )}
      <BuildOrderEditor
        label="Building"
        placeholder="Select a building"
        submitLabel="Submit construction"
        choices={choices}
        makeOrder={(buildingType) => ({ type: OrderType.BUILD_STRUCTURE, planetId, area, buildingType })}
        action={action}
        disabled={full}
      />
    </div>
  )
}
