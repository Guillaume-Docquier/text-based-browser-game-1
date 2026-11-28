import type { GameDetails } from "@api-types"
import type { ReactElement } from "react"
import { useState } from "react"
import type { BuildingId } from "shared/domain/world/buildings/Building.ts"
import type { RefineOrder } from "shared/domain/world/buildings/RefineOrder.ts"
import { PileSchema, type Metal, type ItemId, type Pile } from "shared/domain/world/Item.ts"
import { Button } from "@/components/button.tsx"
import { HaulHistory } from "./HaulHistory.tsx"
export type RefineryPlanning = {
  metals: readonly Metal[]
  orders: readonly RefineOrder[]
  players: GameDetails["players"]
  open: boolean
  pending: boolean
  error: string | undefined
  submit: (id: BuildingId, ids: ItemId[], pile: Pile) => void
  cancel: (id: string) => void
}
export function RefineryPanel({ plan, id, site }: { plan: RefineryPlanning; id: BuildingId; site: number }): ReactElement {
  const [draft, setDraft] = useState<ItemId[]>([]),
    [pile, setPile] = useState<Pile>("DROP_OFF")
  const order = plan.orders.find((o) => o.refineryId === id)
  const selected = plan.metals.filter((m) => draft.includes(m.id)).map((m) => m.id)
  if (selected.length !== draft.length) {
    setDraft(selected)
  }
  return (
    <section aria-label="Refinery" className="space-y-3 px-4 py-3 text-sm">
      <h3 className="font-heading font-semibold">Refinery · Hex {site + 1}</h3>
      {order === undefined ? (
        <fieldset disabled={!plan.open || plan.pending} className="space-y-2">
          <legend>Choose four metals from private drop-off</legend>
          {plan.metals.map((m) => (
            <div key={m.id}>
              <label className="flex items-start gap-2 break-all">
                <input
                  type="checkbox"
                  aria-label={`Refine Metal ${m.id}`}
                  checked={selected.includes(m.id)}
                  disabled={selected.length === 4 && !selected.includes(m.id)}
                  onChange={(e) => {
                    setDraft(e.target.checked ? [...selected, m.id] : selected.filter((i) => i !== m.id))
                  }}
                />
                Metal {m.id}
              </label>
              <span>Producer {plan.players.find((p) => p.id === m.producerPlayerId)?.alias ?? m.producerPlayerId}</span>
              <details>
                <summary>Inspect hauling</summary>
                <HaulHistory legs={m.haulHistory} players={plan.players} />
              </details>
            </div>
          ))}
          <label>
            Alloy output{" "}
            <select
              className="rounded border bg-background p-1"
              value={pile}
              onChange={(e) => {
                setPile(PileSchema.parse(e.target.value))
              }}
            >
              <option value="DROP_OFF">Private drop-off</option>
              <option value="PICKUP">Public pickup</option>
            </select>
          </label>
          <p>{selected.length} of 4 metals selected</p>
          <Button
            size="sm"
            disabled={selected.length !== 4}
            onClick={() => {
              plan.submit(id, selected, pile)
            }}
          >
            Refine into alloy
          </Button>
        </fieldset>
      ) : (
        <section aria-label="Planned refinement" className="space-y-2">
          <h4>Planned refinement · Hex {site + 1}</h4>
          <ul>
            {order.itemIds.map((i) => (
              <li className="break-all" key={i}>
                Metal {i}
              </li>
            ))}
          </ul>
          <p>Alloy output · {order.pile === "PICKUP" ? "Public pickup" : "Private drop-off"}</p>
          <Button
            size="sm"
            disabled={!plan.open || plan.pending}
            onClick={() => {
              plan.cancel(order.id)
            }}
          >
            Cancel refinement
          </Button>
        </section>
      )}
      {plan.error !== undefined && <p role="alert">{plan.error}</p>}
    </section>
  )
}
