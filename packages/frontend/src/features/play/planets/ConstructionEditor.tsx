import type { ReactElement } from "react"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/select.tsx"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"

const options = Object.values(BuildingType)
  .filter((type) => BuildingTraits[type].buildableByOrder)
  .map((value) => ({ value, label: BUILDING_PRESENTATION[value].name }))

type ConstructionEditorProps = {
  selected: BuildingType | null
  onSelect: (type: BuildingType | null) => void
  onSubmit: () => void
  disabled: boolean
  full: boolean
  affordable: boolean
}

export function ConstructionEditor({ selected, onSelect, onSubmit, disabled, full, affordable }: ConstructionEditorProps): ReactElement {
  return (
    <div className="mt-4 space-y-4">
      {full && (
        <Alert>
          <AlertDescription>You have used all construction capacity on this planet.</AlertDescription>
        </Alert>
      )}
      <label className="block space-y-1 text-sm font-medium">
        <span>Building</span>
        <Select<BuildingType> items={options} value={selected} onValueChange={onSelect} disabled={disabled || full}>
          <SelectTrigger aria-label="Building" className="w-full">
            <SelectValue placeholder="Select a building" />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      {selected !== null && <p className="text-sm">Cost: {BuildingTraits[selected].baseCost} credits</p>}
      {!affordable && <p className="text-sm text-destructive">Insufficient available credits.</p>}
      <Button disabled={disabled || full || selected === null || !affordable} onClick={onSubmit}>
        Submit construction
      </Button>
    </div>
  )
}
