import { type ReactElement, useState } from "react"
import type { BuildShipOrderDetails } from "shared/domain/orders/details/BuildShipOrderDetails.ts"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Credits } from "shared/domain/players/Credits.ts"
import { calculateBuildShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildShipOrderCost.ts"
import { calculateBuildStructureOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/select.tsx"
import type { SubmitOrderAction } from "../../actions/useSubmitOrderAction.ts"
import { usePreviewOrder } from "../../orders/OrderDraftContext.tsx"
import { useCreditBalance } from "../../orders/useCreditBalance.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"

type BuildDetails = BuildShipOrderDetails | BuildStructureOrderDetails

type BuildOrderEditorProps<T extends string> = {
  label: string
  placeholder: string
  submitLabel: string
  choices: Array<{ value: T; label: string }>
  makeOrder: (value: T) => BuildDetails
  action: SubmitOrderAction
  disabled?: boolean
}

export function BuildOrderEditor<T extends string>({
  label,
  placeholder,
  submitLabel,
  choices,
  makeOrder,
  action,
  disabled = false,
}: BuildOrderEditorProps<T>): ReactElement {
  const { canChangeOrders, isCurrentPlayerReady } = usePlayGameContext()
  const [selection, select] = useState<BuildDetails>()
  const canBuild = canChangeOrders && !disabled
  const details = canBuild ? selection : undefined
  const preview = useBuildPreview(details)

  return (
    <>
      {isCurrentPlayerReady && <p className="text-muted-foreground">Cancel lock in to change orders.</p>}
      <BuildPicker
        label={label}
        placeholder={placeholder}
        choices={choices}
        disabled={!canBuild || action.isPending}
        onSelect={(value) => {
          select(makeOrder(value))
        }}
      />
      <BuildCost {...preview} />
      <Button
        type="button"
        className="h-auto min-h-9 w-full whitespace-normal"
        disabled={!preview.canSubmit || action.isPending}
        onClick={() => {
          if (details !== undefined) {
            action.submit(details)
          }
        }}
      >
        {submitLabel}
      </Button>
      {action.error !== null && (
        <Alert variant="destructive">
          <AlertDescription>{action.error.message}</AlertDescription>
        </Alert>
      )}
    </>
  )
}

function BuildPicker<T extends string>({
  label,
  placeholder,
  choices,
  disabled,
  onSelect,
}: Pick<BuildOrderEditorProps<T>, "label" | "placeholder" | "choices"> & {
  disabled: boolean
  onSelect: (choice: T) => void
}): ReactElement {
  return (
    <div className="space-y-2">
      <p className="font-medium">{label}</p>
      <Select<T>
        items={choices}
        disabled={disabled}
        onValueChange={(value) => {
          if (value !== null) {
            onSelect(value)
          }
        }}
      >
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {choices.map(({ value, label: name }) => (
            <SelectItem key={value} value={value}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

type Preview = { cost: Credits | undefined; canSubmit: boolean; shortfall: number }

function BuildCost({ cost, shortfall }: Preview): ReactElement | null {
  if (cost === undefined) {
    return null
  }

  return (
    <>
      <dl className="flex flex-wrap justify-between gap-2">
        <dt>Cost</dt>
        <dd className="font-semibold tabular-nums">{cost} credits</dd>
      </dl>
      {shortfall > 0 && (
        <Alert variant="destructive">
          <AlertDescription>Not enough available credits. You need {shortfall} more.</AlertDescription>
        </Alert>
      )}
    </>
  )
}

function useBuildPreview(details: BuildDetails | undefined): Preview {
  const balance = useCreditBalance()
  const cost = details === undefined ? undefined : buildCost(details)
  const shortfall = cost === undefined ? undefined : balance?.shortfall(cost)
  const canSubmit = shortfall === 0
  usePreviewOrder(details, canSubmit ? cost : undefined)
  return { cost, canSubmit, shortfall: shortfall ?? 0 }
}

function buildCost(details: BuildDetails): Credits {
  return details.type === OrderType.BUILD_SHIP ? calculateBuildShipOrderCost(details) : calculateBuildStructureOrderCost(details)
}
