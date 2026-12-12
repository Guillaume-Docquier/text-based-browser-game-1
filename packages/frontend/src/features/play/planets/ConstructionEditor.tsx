import { Info } from "lucide-react"
import type { ReactElement } from "react"
import type { ConstructionOrder } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/select.tsx"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"

const BUILDING_OPTIONS = Object.values(BuildingType)
  .filter((type) => BuildingTraits[type].canBuild)
  .map((value) => ({ value, label: BUILDING_PRESENTATION[value].name }))

export function ConstructionEditor({
  value,
  isDraftValid,
  capacityFull,
  disabled,
  onSelect,
  onSubmit,
}: {
  value: BuildingType | null
  isDraftValid: boolean
  capacityFull: boolean
  disabled: boolean
  onSelect: (type: BuildingType | null) => void
  onSubmit: () => void
}): ReactElement {
  return (
    <div className="mt-4 space-y-3 border-t pt-4">
      {capacityFull && (
        <Alert>
          <Info />
          <AlertDescription>You have used all construction capacity on this planet.</AlertDescription>
        </Alert>
      )}
      <Select<BuildingType> value={value} items={BUILDING_OPTIONS} disabled={disabled || capacityFull} onValueChange={onSelect}>
        <SelectTrigger aria-label="Building" className="w-full">
          <SelectValue placeholder="Select a building" />
        </SelectTrigger>
        <SelectContent>
          {BUILDING_OPTIONS.map(({ value: type, label }) => (
            <SelectItem key={type} value={type}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value !== null && (
        <p className="text-sm">
          {BuildingTraits[value].baseCost} credits
          {!isDraftValid && !disabled && !capacityFull && <span className="ml-2 text-destructive">Insufficient credits</span>}
        </p>
      )}
      <Button type="button" className="w-full" disabled={disabled || !isDraftValid} onClick={onSubmit}>
        Submit construction
      </Button>
    </div>
  )
}

export function CommittedConstruction({
  order,
  canCancel,
  onCancel,
}: {
  order: ConstructionOrder
  canCancel: boolean
  onCancel: () => void
}): ReactElement {
  return (
    <div className="mt-4 space-y-3 border-t pt-4">
      <h3 className="font-heading text-lg font-semibold">{BUILDING_PRESENTATION[order.buildingType].name}</h3>
      <p className="text-sm">Committed cost {BuildingTraits[order.buildingType].baseCost} credits</p>
      <Button type="button" variant="outline" className="w-full" disabled={!canCancel} onClick={onCancel}>
        Cancel construction
      </Button>
    </div>
  )
}
