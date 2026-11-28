import type { PlayerView } from "@api-types"
import { useState, type ReactElement } from "react"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import {
  type constructionProblem,
  CONSTRUCTION_COST,
  ConstructibleTypeSchema,
  type ConstructionOrder,
} from "shared/domain/world/buildings/ConstructionOrder.ts"
import { Button } from "@/components/button.tsx"
import { formatCredits } from "@/lib/formatCredits.ts"

export const CONSTRUCTION_NAMES = {
  TRADE_CENTER: "Trade center",
  SHIPYARD: "Shipyard",
  MINE: "Mine",
  REFINERY: "Refinery",
} satisfies Record<ConstructionOrder["type"], string>
export type ConstructionPlanning = {
  playerId: PlayerView["player"]["id"]
  turn: number
  available: string
  orders: PlayerView["constructionOrders"]
  open: boolean
  pending: boolean
  error: string | undefined
  submit: (site: number, type: ConstructionOrder["type"]) => void
  cancel: (id: ConstructionOrder["id"]) => void
}

export function ConstructionPanel({
  plan,
  order,
  site,
  problemFor,
}: {
  plan: ConstructionPlanning
  order: ConstructionOrder | undefined
  site: number
  problemFor: (type: ConstructionOrder["type"]) => ReturnType<typeof constructionProblem>
}): ReactElement {
  const [type, setType] = useState<ConstructionOrder["type"]>()
  const problem = type === undefined ? undefined : problemFor(type)
  const available = plan.available
  const disabled = !plan.open || plan.pending
  return (
    <section aria-label="Command center construction" className="space-y-3 border-t border-border/60 px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-heading font-semibold">Command center construction</h3>
        <span className="text-sm tabular-nums">{formatCredits(available)} credits available</span>
      </div>
      {order === undefined ? (
        <>
          <label className="flex flex-wrap items-center gap-3 text-sm">
            Building to construct
            <select
              value={type ?? ""}
              disabled={disabled}
              className="rounded border border-border bg-background px-2 py-1.5"
              onChange={(event) => {
                setType(ConstructibleTypeSchema.safeParse(event.target.value).data)
              }}
            >
              <option value="">Choose a building</option>
              <option value={BuildingType.TRADE_CENTER}>Trade center · {CONSTRUCTION_COST.TRADE_CENTER} credits</option>
              <option value={BuildingType.REFINERY}>Refinery · {CONSTRUCTION_COST.REFINERY} credits</option>
              <option value={BuildingType.MINE}>Mine · {CONSTRUCTION_COST.MINE} credits</option>
              <option value={BuildingType.SHIPYARD}>Shipyard · {CONSTRUCTION_COST.SHIPYARD} credits</option>
            </select>
          </label>
          {type !== undefined && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>{constructionDescription(type, site, problem)}</span>
              {problem === "INSUFFICIENT_CREDITS" && <span>Insufficient available credits.</span>}
              <Button
                size="sm"
                disabled={disabled || problem !== undefined}
                onClick={() => {
                  plan.submit(site, type)
                }}
              >
                Submit construction
              </Button>
            </div>
          )}
        </>
      ) : (
        <PlannedConstruction order={order} disabled={disabled} cancel={plan.cancel} />
      )}
      {!plan.open && <p className="text-sm text-muted-foreground">Planning closed</p>}
      {plan.error !== undefined && (
        <p role="alert" className="text-sm text-destructive">
          {plan.error}
        </p>
      )}
    </section>
  )
}

function PlannedConstruction({
  order,
  disabled,
  cancel,
}: {
  order: ConstructionOrder
  disabled: boolean
  cancel: ConstructionPlanning["cancel"]
}): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>
        <strong>Planned {CONSTRUCTION_NAMES[order.type].toLowerCase()}</strong> · Hex {order.site + 1} · {order.cost} credits reserved
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => {
          cancel(order.id)
        }}
      >
        Cancel construction
      </Button>
    </div>
  )
}

function constructionDescription(type: ConstructionOrder["type"], site: number, problem: ReturnType<typeof constructionProblem>): string {
  if (problem === "SITE_UNAVAILABLE") {
    return "Select an empty surface hex."
  }
  return `${CONSTRUCTION_NAMES[type]} on Hex ${site + 1} · ${CONSTRUCTION_COST[type]} credits`
}
