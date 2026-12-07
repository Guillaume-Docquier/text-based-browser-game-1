import { type ReactElement, useEffect, useState } from "react"
import type { Order } from "shared/domain/orders/Order.ts"
import { ConstructibleTypeSchema, type Building, type ConstructibleType } from "shared/domain/world/buildings/Building.ts"
import type { BuildingAction } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { CONSTRUCTION_COST } from "shared/domain/world/buildings/ConstructionOrder.ts"
import type { TurnPlan } from "shared/turn-planning/planTurn.ts"
import { Button } from "@/components/button.tsx"
import { formatCredits } from "@/lib/formatCredits.ts"
import { useOrderDraft } from "../PlayContext.tsx"
import { BUILDING_APPEARANCE } from "./buildingPresentation.ts"

export type BuildingPlanning = {
  rules: TurnPlan
  turn: number
  open: boolean
  pending: boolean
  error: string | undefined
  submit: (order: Order) => void
  cancel: (id: string) => void
}
export type AcceptedBuildingOrder = TurnPlan["accepted"][number]

export function ConstructionPanel({
  plan,
  builder,
  action,
  target,
  accepted,
}: {
  plan: BuildingPlanning
  builder: Building
  action: Extract<BuildingAction, { type: "construction" }>
  target: number | undefined
  accepted: AcceptedBuildingOrder | undefined
}): ReactElement {
  const [type, setType] = useState<ConstructibleType>()
  const publish = useOrderDraft()
  const buildingId = builder.id
  const active = plan.open && accepted === undefined
  useEffect(() => {
    publish(
      active && type !== undefined && target !== undefined
        ? { type: "construction", buildingId, buildingType: type, site: target }
        : undefined,
    )
  }, [active, type, target, buildingId, publish])

  const eligible = plan.rules.constructionChoices(buildingId, target === undefined ? {} : { site: target }).buildingTypes
  const order = accepted?.order.payload
  const disabled = !plan.open || plan.pending
  return (
    <section aria-label={`${BUILDING_APPEARANCE[builder.type].name} construction`} className="space-y-3 border-t pt-3 text-sm">
      <h3 className="font-heading font-semibold">Construction</h3>
      <p className="text-muted-foreground">{formatCredits(plan.rules.available)} credits available</p>
      {order?.type === "construction" && accepted !== undefined ? (
        <>
          <p>
            <strong>Planned {BUILDING_APPEARANCE[order.buildingType].name.toLowerCase()}</strong> · Hex {order.site + 1} ·{" "}
            {accepted.reservations.cost} credits reserved
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => {
              plan.cancel(accepted.order.id)
            }}
          >
            Cancel construction
          </Button>
        </>
      ) : (
        <>
          <label className="grid gap-1">
            Building to construct
            <select
              value={type ?? ""}
              disabled={disabled}
              className="min-w-0 rounded border bg-background px-2 py-1.5"
              onChange={(event) => {
                setType(ConstructibleTypeSchema.safeParse(event.target.value).data)
              }}
            >
              <option value="">Choose a building</option>
              {action.buildingTypes.map((option) => (
                <option key={option} value={option}>
                  {BUILDING_APPEARANCE[option].name} · {CONSTRUCTION_COST[option]} credits
                </option>
              ))}
            </select>
          </label>
          {type !== undefined && (
            <>
              <p>
                {target === undefined
                  ? "Select an empty surface hex."
                  : `${BUILDING_APPEARANCE[type].name} on Hex ${target + 1} · ${CONSTRUCTION_COST[type]} credits`}
              </p>
              {target !== undefined && !eligible.includes(type) && (
                <p>This construction is unavailable with the current reservations and credits.</p>
              )}
              <Button
                size="sm"
                disabled={disabled || target === undefined || !eligible.includes(type)}
                onClick={() => {
                  if (target !== undefined) {
                    plan.submit({ type: "construction", buildingId, buildingType: type, site: target })
                  }
                }}
              >
                Submit construction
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
