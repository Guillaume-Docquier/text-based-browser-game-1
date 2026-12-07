import type { PlayerView, Planet } from "@api-types"
import { type ReactElement, useState } from "react"
import type { Building, BuildingId } from "shared/domain/world/buildings/Building.ts"
import { BUILDING_DEFINITIONS } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { shipbuildProblem, SHIPBUILD_COST } from "shared/domain/world/buildings/ShipbuildOrder.ts"
import { type ShipType, ShipSchema, SHIP_NAMES } from "shared/domain/world/ships/Ship.ts"
import { Button } from "@/components/button.tsx"
import { formatCredits } from "@/lib/formatCredits.ts"

export type ShipbuildingPlanning = {
  orders: PlayerView["shipbuildOrders"]
  open: boolean
  pending: boolean
  available: string
  error: string | undefined
  submit: (yardId: BuildingId, type: ShipType) => void
  cancel: (orderId: string) => void
}
export function ShipyardPanel({
  yard,
  planet,
  plan,
}: {
  yard: Building
  planet: Pick<Planet, "name" | "coordinates">
  plan: ShipbuildingPlanning
}): ReactElement {
  const [type, setType] = useState<ShipType>()
  const order = plan.orders.find((candidate) => candidate.yardId === yard.id)
  const problem = type === undefined ? undefined : shipbuildProblem(yard.id, plan.orders, plan.available, type)
  const disabled = !plan.open || plan.pending
  const production = BUILDING_DEFINITIONS[yard.type].actions.find((action) => action.type === "shipbuilding")
  return (
    <section aria-label="Shipyard production" className="space-y-3 border-t border-border/60 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-heading text-base font-semibold">Shipyard production</h3>
        <span>{formatCredits(plan.available)} credits available</span>
      </div>
      <p>
        Shipyard on Hex {yard.site + 1} · {planet.name} · {planet.coordinates}
      </p>
      {order === undefined ? (
        <>
          <label className="flex flex-wrap items-center gap-3">
            Ship to build
            <select
              value={type ?? ""}
              disabled={disabled}
              className="rounded border border-border bg-background px-2 py-1.5"
              onChange={(event) => {
                setType(ShipSchema.shape.type.safeParse(event.target.value).data)
              }}
            >
              <option value="">Choose a ship</option>
              {production?.shipTypes.map((option) => (
                <option key={option} value={option}>
                  {SHIP_NAMES[option]} · {SHIPBUILD_COST[option]} credits
                </option>
              ))}
            </select>
          </label>
          {type !== undefined && (
            <div className="flex flex-wrap items-center gap-3">
              <span>
                {SHIP_NAMES[type]} · {SHIPBUILD_COST[type]} credits
              </span>
              {problem === "INSUFFICIENT_CREDITS" && <span>Insufficient available credits.</span>}
              <Button
                size="sm"
                disabled={disabled || problem !== undefined}
                onClick={() => {
                  plan.submit(yard.id, type)
                }}
              >
                Build ship
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <strong>Planned {SHIP_NAMES[order.type].toLowerCase()}</strong>
          <span>{order.cost} credits reserved</span>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => {
              plan.cancel(order.id)
            }}
          >
            Cancel shipbuild
          </Button>
        </div>
      )}
      {!plan.open && <p>Planning closed</p>}
      {plan.error !== undefined && <p role="alert">{plan.error}</p>}
    </section>
  )
}
