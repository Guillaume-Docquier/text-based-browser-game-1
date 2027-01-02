import type { KnownPlanetView } from "@api-types"
import { type ReactElement, useState } from "react"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { Alert, AlertDescription } from "@/components/alert.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/select.tsx"
import type { SubmitOrderAction } from "../../actions/useSubmitOrderAction.ts"
import { usePlayGameContext } from "../../PlayContext.tsx"
import { BuildingTraitItems } from "../building-traits/BuildingTraitItems.tsx"
import { BuildingHeader } from "../BuildingDetails.tsx"
import { BUILDING_PRESENTATION } from "../buildingPresentation.ts"
import { BuildOrderActions } from "./BuildOrderControls.tsx"

const choices = Object.values(BuildingType).map((value) => ({
  value,
  label: BUILDING_PRESENTATION[value].name,
  art: BUILDING_PRESENTATION[value].art,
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
  const canBuild = canChangeOrders && !full

  return (
    <>
      {isCurrentPlayerReady && <p className="text-muted-foreground">Cancel lock in to change orders.</p>}
      {full && (
        <Alert>
          <AlertDescription>You have used all construction capacity on this planet.</AlertDescription>
        </Alert>
      )}
      <BuildingPicker
        selected={selection?.buildingType}
        disabled={!canBuild || action.isPending}
        onSelect={(buildingType) => {
          select({ type: OrderType.BUILD_STRUCTURE, planetId: planet.id, area, buildingType })
        }}
      />
      {selection !== undefined && (
        <BuildingTraitItems traits={BuildingTraits[selection.buildingType]} metalDensity={planet.metalDensity} owned={undefined} />
      )}
      {canBuild && selection !== undefined && <BuildOrderActions details={selection} action={action} />}
    </>
  )
}

function BuildingPicker({
  selected,
  disabled,
  onSelect,
}: {
  selected: BuildingType | undefined
  disabled: boolean
  onSelect: (type: BuildingType) => void
}): ReactElement {
  return (
    <Select<BuildingType>
      items={choices}
      value={selected ?? null}
      disabled={disabled}
      onValueChange={(value) => {
        if (value !== null) {
          onSelect(value)
        }
      }}
    >
      <SelectTrigger
        aria-label="Building"
        aria-description={selected === undefined ? "Select a building" : BUILDING_PRESENTATION[selected].name}
        className="w-full rounded-lg border-border bg-muted py-[3px] pr-2.5 pl-0 text-foreground data-placeholder:text-foreground data-[size=default]:h-auto focus-visible:border-sky-300/75 focus-visible:ring-sky-300/15 aria-expanded:border-sky-300/75 aria-expanded:ring-2 aria-expanded:ring-sky-300/15 aria-expanded:[&>svg]:rotate-180"
      >
        <BuildingHeader type={selected} selectable />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="w-(--anchor-width) rounded-lg border border-input bg-card p-1">
        {choices.map(({ value, label, art, cost: price }) => (
          <SelectItem
            key={value}
            value={value}
            label={label}
            aria-label={label}
            aria-description={`${price} credits`}
            className="group h-11 cursor-pointer rounded-md py-1 pl-2 pr-2.5 [&>div]:min-w-0 [&>div]:flex-1 [&>span]:hidden data-selected:text-sky-300 data-highlighted:bg-sky-300/15! data-highlighted:ring-1 data-highlighted:ring-sky-300/30 data-highlighted:ring-inset"
          >
            <span className="flex w-full items-center gap-3 text-[15px]">
              <img src={art} alt="" className="size-8 object-contain" />
              {label}
              <span className="ml-auto text-sm font-semibold tabular-nums group-data-highlighted:text-sky-300!">${price}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
