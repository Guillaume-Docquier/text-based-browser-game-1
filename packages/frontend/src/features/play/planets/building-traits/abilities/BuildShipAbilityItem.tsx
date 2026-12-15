import type { ReactElement } from "react"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { Button } from "@/components/button.tsx"
import { Select, SelectTrigger, SelectValue } from "@/components/select.tsx"
import { SHIP_PRESENTATION } from "@/features/play/ships/shipPresentation.ts"

export function BuildShipAbilityItem(): ReactElement {
  return (
    <div className="space-y-4">
      <h4 className="font-heading text-base font-semibold">Build ship</h4>
      <div className="space-y-2">
        <p className="text-muted-foreground">Ship type</p>
        <Select disabled defaultValue={ShipType.SCOUT} items={[{ value: ShipType.SCOUT, label: SHIP_PRESENTATION[ShipType.SCOUT].name }]}>
          <SelectTrigger aria-label="Ship type" className="w-full">
            <SelectValue />
          </SelectTrigger>
        </Select>
      </div>
      <dl className="flex justify-between gap-3">
        <dt>Cost</dt>
        <dd className="font-semibold">X credits</dd>
      </dl>
      <Button type="button" disabled className="h-auto min-h-9 w-full py-2 whitespace-normal">
        Submit build order
      </Button>
    </div>
  )
}
