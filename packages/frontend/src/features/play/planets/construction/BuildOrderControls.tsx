import type { ReactElement } from "react"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import type { Credits } from "shared/domain/players/Credits.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/select.tsx"
import type { SubmitOrderAction } from "../../actions/useSubmitOrderAction.ts"
import { usePreviewOrder } from "../../orders/OrderPreviewContext.tsx"
import { useCreditBalance } from "../../orders/useCreditBalance.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"

export function BuildPicker<T extends string>({
  label,
  placeholder,
  choices,
  disabled,
  onSelect,
}: {
  label: string
  placeholder: string
  choices: Array<{ value: T; label: string }>
  disabled: boolean
  onSelect: (choice: T) => void
}): ReactElement {
  const { isCurrentPlayerReady } = usePlayGameContext()
  return (
    <div className="space-y-2">
      {isCurrentPlayerReady && <p className="text-muted-foreground">Cancel lock in to change orders.</p>}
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

type Preview = { cost: Credits | undefined; affordable: boolean | undefined }

function BuildCost({ cost, affordable }: Preview): ReactElement | null {
  if (cost === undefined) {
    return null
  }

  return (
    <>
      <dl className="flex flex-wrap justify-between gap-2">
        <dt>Cost</dt>
        <dd className="font-semibold tabular-nums">{cost} credits</dd>
      </dl>
      {affordable === false && (
        <Alert variant="destructive">
          <AlertDescription>Not enough available credits.</AlertDescription>
        </Alert>
      )}
    </>
  )
}

export function BuildOrderActions({
  details,
  cost,
  action,
  submitLabel,
}: {
  details: OrderDetails | undefined
  cost: Credits | undefined
  action: SubmitOrderAction
  submitLabel: string
}): ReactElement {
  const balance = useCreditBalance()
  const affordable = cost === undefined ? undefined : balance?.canAfford(cost)
  usePreviewOrder(details, affordable === true ? cost : undefined)
  return (
    <>
      <BuildCost cost={cost} affordable={affordable} />
      <Button
        type="button"
        className="h-auto min-h-9 w-full whitespace-normal"
        disabled={affordable !== true || action.isPending}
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
