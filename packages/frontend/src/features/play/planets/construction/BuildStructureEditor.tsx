import { type ReactElement, useState } from "react"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Credits } from "shared/domain/players/Credits.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { calculateBuildStructureOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/select.tsx"
import type { SubmitOrderAction } from "../../actions/useSubmitOrderAction.ts"
import { usePreviewOrder } from "../../orders/OrderDraftContext.tsx"
import { useCreditBalance } from "../../orders/useCreditBalance.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"

const choices = Object.values(BuildingType).map((value) => ({ value, label: BUILDING_PRESENTATION[value].name }))

type EditorProps = {
  area: AreaNumber
  planetId: PlanetId
  full: boolean
  action: SubmitOrderAction
}

export function BuildStructureEditor({ area, planetId, full, action }: EditorProps): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const [selection, select] = useState<BuildStructureOrderDetails>()
  const canBuild = canChangeOrders && !full
  const { cost, canSubmit, insufficientCredits } = useBuildPreview(canBuild ? selection : undefined)

  return (
    <div className="mt-4 space-y-4 border-t pt-4 text-sm">
      <ConstructionLimits full={full} />
      <BuildingPicker
        disabled={!canBuild || action.isPending}
        selection={selection}
        onSelect={(buildingType) => {
          select({ type: OrderType.BUILD_STRUCTURE, planetId, area, buildingType })
        }}
      />
      {cost !== undefined && (
        <dl className="flex flex-wrap justify-between gap-2">
          <dt>Cost</dt>
          <dd className="font-semibold tabular-nums">{cost} credits</dd>
        </dl>
      )}
      {insufficientCredits && (
        <Alert variant="destructive">
          <AlertDescription>Not enough available credits.</AlertDescription>
        </Alert>
      )}
      <Button
        type="button"
        className="h-auto min-h-9 w-full whitespace-normal"
        disabled={!canSubmit || action.isPending}
        onClick={() => {
          if (selection !== undefined) {
            action.submit(selection)
          }
        }}
      >
        Submit construction
      </Button>
      {action.error !== null && (
        <Alert variant="destructive">
          <AlertDescription>{action.error.message}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

function useBuildPreview(selection: BuildStructureOrderDetails | undefined): {
  cost: Credits | undefined
  canSubmit: boolean
  insufficientCredits: boolean
} {
  const { gameId, turn, player } = usePlayGameContext().playerView
  const balance = useCreditBalance()
  const cost = selection === undefined ? undefined : calculateBuildStructureOrderCost({ ...selection, gameId, turn, playerId: player.id })
  const affordable = cost === undefined ? undefined : balance?.canAfford(cost)
  usePreviewOrder(selection, affordable === true ? cost : undefined)
  return { cost, canSubmit: affordable === true, insufficientCredits: affordable === false }
}

function ConstructionLimits({ full }: { full: boolean }): ReactElement {
  const { isCurrentPlayerReady } = usePlayGameContext()
  return (
    <>
      {full && (
        <Alert>
          <AlertDescription>You have used all construction capacity on this planet.</AlertDescription>
        </Alert>
      )}
      {isCurrentPlayerReady && <p className="text-muted-foreground">Cancel lock in to change orders.</p>}
    </>
  )
}

function BuildingPicker({
  disabled,
  selection,
  onSelect,
}: {
  disabled: boolean
  selection: BuildStructureOrderDetails | undefined
  onSelect: (buildingType: BuildingType) => void
}): ReactElement {
  return (
    <div className="space-y-2">
      <p className="font-medium">Building</p>
      <Select<BuildingType>
        items={choices}
        disabled={disabled}
        value={selection?.buildingType ?? null}
        onValueChange={(buildingType) => {
          if (buildingType !== null) {
            onSelect(buildingType)
          }
        }}
      >
        <SelectTrigger aria-label="Building" className="w-full">
          <SelectValue placeholder="Select a building" />
        </SelectTrigger>
        <SelectContent>
          {choices.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
