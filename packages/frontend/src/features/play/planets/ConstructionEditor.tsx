import type { OrdersForTurn } from "@api-types"
import { Result } from "@guillaume-docquier/tools-ts"
import type { ReactElement } from "react"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Credits } from "shared/domain/players/Credits.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { ConstructionErrorMessages, type ConstructionError } from "shared/game-rules/buildings/ConstructionRules.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/select.tsx"
import { BuildingTraitItems } from "./building-traits/BuildingTraitItems.tsx"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"

export type PlanetConstruction = {
  playerId: PlayerId
  credits: Credits
  orders: OrdersForTurn["orders"]
  draft: BuildStructureOrderDetails | undefined
  canEdit: boolean
  pending: boolean
  error: string | undefined
  onDraft: (order: BuildStructureOrderDetails | undefined) => void
  onSubmit: (order: BuildStructureOrderDetails) => void
  onCancel: (id: OrderId) => void
}

const BUILD_OPTIONS = Object.values(BuildingType)
  .filter((type) => BuildingTraits[type].canBuild)
  .map((value) => ({
    value,
    label: BUILDING_PRESENTATION[value].name,
  }))

function ConstructionNotice({
  canEdit,
  remainingCapacity,
  validation,
  error,
}: {
  canEdit: boolean
  remainingCapacity: number
  validation: Result<Credits, ConstructionError> | undefined
  error: string | undefined
}): ReactElement {
  const validationError = validation !== undefined && Result.isFailure(validation) ? ConstructionErrorMessages[validation.error] : undefined
  return (
    <>
      {remainingCapacity <= 0 && (
        <Alert>
          <AlertDescription>All construction capacity on this planet has been used this turn.</AlertDescription>
        </Alert>
      )}
      {!canEdit && (
        <p className="text-sm text-muted-foreground">
          Construction orders can be changed while the turn is open and you are not locked in.
        </p>
      )}
      {validationError !== undefined && remainingCapacity > 0 && (
        <Alert variant="destructive">
          <AlertDescription>{validationError}</AlertDescription>
        </Alert>
      )}
      {error !== undefined && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </>
  )
}

function SubmitConstruction({
  selected,
  validation,
  disabled,
  onSubmit,
}: {
  selected: BuildStructureOrderDetails | undefined
  validation: Result<Credits, ConstructionError> | undefined
  disabled: boolean
  onSubmit: PlanetConstruction["onSubmit"]
}): ReactElement {
  const canSubmit = selected !== undefined && validation !== undefined && Result.isSuccess(validation)
  if (disabled || !canSubmit) {
    return (
      <Button className="w-full" disabled>
        Submit build order
      </Button>
    )
  }
  return (
    <Button
      className="w-full"
      onClick={() => {
        onSubmit(selected)
      }}
    >
      Submit build order
    </Button>
  )
}

export function ConstructionEditor({
  construction,
  planetId,
  area,
  remainingCapacity,
  validation,
}: {
  construction: PlanetConstruction
  planetId: PlanetId
  area: number
  remainingCapacity: number
  validation: Result<Credits, ConstructionError> | undefined
}): ReactElement {
  const selected = construction.draft?.area === area ? construction.draft : undefined
  const disabled = !construction.canEdit || construction.pending || remainingCapacity <= 0

  return (
    <div className="mt-5 space-y-4">
      <h3 className="font-heading text-lg font-semibold">Construct building</h3>
      <ConstructionNotice
        canEdit={construction.canEdit}
        remainingCapacity={remainingCapacity}
        validation={validation}
        error={construction.error}
      />
      <Select
        items={BUILD_OPTIONS}
        value={selected?.buildingType ?? null}
        disabled={disabled}
        onValueChange={(type: BuildingType | null) => {
          construction.onDraft(
            type === null ? undefined : { type: OrderType.BUILD_STRUCTURE, planetId, area: AreaNumber.create(area), buildingType: type },
          )
        }}
      >
        <SelectTrigger aria-label="Building type" className="w-full">
          <SelectValue placeholder="Choose a building" />
        </SelectTrigger>
        <SelectContent>
          {BUILD_OPTIONS.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selected !== undefined && (
        <>
          <p className="text-sm">{BUILDING_PRESENTATION[selected.buildingType].description}</p>
          <BuildingTraitItems traits={BuildingTraits[selected.buildingType]} />
          <p className="font-medium tabular-nums">Cost: {BuildingTraits[selected.buildingType].baseCost} credits</p>
        </>
      )}
      <SubmitConstruction selected={selected} validation={validation} disabled={disabled} onSubmit={construction.onSubmit} />
    </div>
  )
}
