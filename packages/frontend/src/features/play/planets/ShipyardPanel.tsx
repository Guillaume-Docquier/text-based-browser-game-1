import type { Planet } from "@api-types"
import { type ReactElement, useState } from "react"
import type { Building } from "shared/domain/world/buildings/Building.ts"
import type { BuildingAction } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { SHIPBUILD_COST } from "shared/domain/world/buildings/ShipbuildOrder.ts"
import { type ShipType, ShipSchema, SHIP_NAMES } from "shared/domain/world/ships/Ship.ts"
import { Button } from "@/components/button.tsx"
import { formatCredits } from "@/lib/formatCredits.ts"
import { useOrderDraft } from "../PlayContext.tsx"
import { BUILDING_APPEARANCE } from "./buildingPresentation.ts"
import type { AcceptedBuildingOrder, BuildingPlanning } from "./ConstructionPanel.tsx"

export function ShipyardPanel({
  yard,
  planet,
  plan,
  action,
  accepted,
}: {
  yard: Building
  planet: Pick<Planet, "name" | "coordinates">
  plan: BuildingPlanning
  action: Extract<BuildingAction, { type: "shipbuilding" }>
  accepted: AcceptedBuildingOrder | undefined
}): ReactElement {
  const [type, setType] = useState<ShipType>()
  const name = BUILDING_APPEARANCE[yard.type].name
  const publish = useOrderDraft()
  const order = accepted?.order.payload
  const eligible = plan.rules.shipbuildingChoices(yard.id)
  const disabled = !plan.open || plan.pending
  return (
    <section aria-label={`${name} production`} className="space-y-3 border-t pt-3 text-sm">
      <h3 className="font-heading font-semibold">Ship production</h3>
      <p className="text-muted-foreground">{formatCredits(plan.rules.available)} credits available</p>
      <p>
        {name} on Hex {yard.site + 1} · {planet.name} · {planet.coordinates}
      </p>
      {order?.type === "shipbuilding" && accepted !== undefined ? (
        <>
          <p>
            <strong>Planned {SHIP_NAMES[order.shipType].toLowerCase()}</strong> · {accepted.reservations.cost} credits reserved
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => {
              plan.cancel(accepted.order.id)
            }}
          >
            Cancel shipbuild
          </Button>
        </>
      ) : (
        <>
          <label className="grid gap-1">
            Ship to build
            <select
              value={type ?? ""}
              disabled={disabled}
              className="min-w-0 rounded border bg-background px-2 py-1.5"
              onChange={(event) => {
                const choice = ShipSchema.shape.type.safeParse(event.target.value).data
                setType(choice)
                publish(choice === undefined ? undefined : { type: "shipbuilding", buildingId: yard.id, shipType: choice })
              }}
            >
              <option value="">Choose a ship</option>
              {action.shipTypes.map((option) => (
                <option key={option} value={option}>
                  {SHIP_NAMES[option]} · {SHIPBUILD_COST[option]} credits
                </option>
              ))}
            </select>
          </label>
          {type !== undefined && (
            <>
              <p>
                {SHIP_NAMES[type]} · {SHIPBUILD_COST[type]} credits
              </p>
              {!eligible.includes(type) && <p>Insufficient available credits.</p>}
              <Button
                size="sm"
                disabled={disabled || !eligible.includes(type)}
                onClick={() => {
                  plan.submit({ type: "shipbuilding", buildingId: yard.id, shipType: type })
                }}
              >
                Build ship
              </Button>
            </>
          )}
        </>
      )}
      {!plan.open && <p>Planning closed</p>}
      {plan.error !== undefined && (
        <p role="alert" className="text-destructive">
          {plan.error}
        </p>
      )}
    </section>
  )
}
