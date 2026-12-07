import type { ReactElement } from "react"
import { itemName, type Item, type ItemId } from "shared/domain/world/Item.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { Button } from "@/components/button.tsx"
import type { ReleaseOrder } from "../planPlayerView.ts"
import { useInventoryDraft } from "../useInventoryDraft.ts"

export type ReleasePanelProps = {
  colony: string
  items: readonly Item[]
  planetId: PlanetId
  orders: readonly ReleaseOrder[]
  open: boolean
  pending: boolean
  error?: string
  submit: (ids: ItemId[]) => void
  cancel: (id: string) => void
}

export function ReleasePanel({ colony, items, planetId, orders, open, pending, error, submit, cancel }: ReleasePanelProps): ReactElement {
  const { selected, choices, toggle, canSubmit } = useInventoryDraft({ type: "release", planetId })
  const available = items.filter((item) => choices.itemIds.includes(item.id))
  return (
    <section aria-label="Release items" className="min-w-0 space-y-3 rounded-xl border border-border/70 bg-card px-5 py-4">
      <h2 className="font-heading text-lg font-semibold">Release items</h2>
      {available.length > 0 && (
        <fieldset disabled={!open || pending} className="space-y-2">
          <legend className="mb-2 text-sm">Choose owned items to make public</legend>
          {available.map((item) => (
            <label key={item.id} className="flex items-start gap-2 break-all text-sm">
              <input
                type="checkbox"
                className="mt-1"
                aria-label={`Release ${itemName(item.type)} ${item.id}`}
                checked={selected.includes(item.id)}
                onChange={(e) => {
                  toggle(item.id, e.target.checked)
                }}
              />
              {itemName(item.type)} {item.id} {selected.includes(item.id) && <small>Draft</small>}
            </label>
          ))}
          <Button
            size="sm"
            disabled={!canSubmit}
            onClick={() => {
              submit(selected)
            }}
          >
            Make public
          </Button>
        </fieldset>
      )}
      {available.length === 0 && <p className="text-sm text-muted-foreground">No owned items available to release.</p>}
      {orders.map((order) => (
        <section key={order.id} aria-label="Planned release" className="space-y-2 rounded-md border border-border p-3">
          <h3 className="text-sm font-semibold">Planned release</h3>
          <p className="text-sm">{colony} · Owned → Public</p>
          <ul className="space-y-1 break-all text-sm">
            {order.itemIds.map((id) => (
              <li key={id}>
                {itemName(items.find((i) => i.id === id)?.type ?? "METAL")} {id}
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="outline"
            disabled={!open || pending}
            onClick={() => {
              cancel(order.id)
            }}
          >
            Cancel release
          </Button>
        </section>
      ))}
      {error !== undefined && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
